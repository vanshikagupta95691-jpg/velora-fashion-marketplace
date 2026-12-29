import { prisma } from "../config/prisma.js";
import AppError from "../utils/AppError.js";

const cartInclude = {
  items: {
    orderBy: { createdAt: "asc" },
    include: {
      variant: {
        include: {
          product: {
            include: {
              category: true,
              images: { orderBy: { position: "asc" } }
            }
          }
        }
      }
    }
  }
};

const getOrCreateCart = async (userId) =>
  prisma.cart.upsert({
    where: { userId },
    create: { userId },
    update: {},
    include: cartInclude
  });

const rentalDaysBetween = (start, end) => {
  const startDay = Date.UTC(
    start.getUTCFullYear(),
    start.getUTCMonth(),
    start.getUTCDate()
  );
  const endDay = Date.UTC(
    end.getUTCFullYear(),
    end.getUTCMonth(),
    end.getUTCDate()
  );

  return Math.floor((endDay - startDay) / 86400000) + 1;
};

const calculateCart = (cart) => {
  let subtotal = 0;
  let rentalCharges = 0;
  let securityDeposits = 0;

  const items = cart.items.map((item) => {
    const product = item.variant.product;
    const quantity = item.quantity;
    const isRental = product.type === "RENTAL";

    let unitPrice = Number(product.price);
    let rentalDays = 0;
    let itemTotal = unitPrice * quantity;
    let deposit = 0;

    if (isRental) {
      if (!item.rentalStartDate || !item.rentalEndDate) {
        rentalDays = 0;
        itemTotal = 0;
      } else {
        rentalDays = rentalDaysBetween(
          item.rentalStartDate,
          item.rentalEndDate
        );

        unitPrice = Number(product.rentalPricePerDay);
        itemTotal = unitPrice * rentalDays * quantity;
      }

      deposit = Number(product.securityDeposit ?? 0) * quantity;
      rentalCharges += itemTotal;
      securityDeposits += deposit;
    } else {
      subtotal += itemTotal;
    }

    return {
      ...item,
      pricing: {
        type: product.type,
        unitPrice,
        quantity,
        rentalDays,
        itemTotal,
        securityDeposit: deposit
      }
    };
  });

  subtotal += rentalCharges;

  return {
    id: cart.id,
    items,
    summary: {
      subtotal: Number(subtotal.toFixed(2)),
      rentalCharges: Number(rentalCharges.toFixed(2)),
      securityDeposits: Number(securityDeposits.toFixed(2)),
      totalPayable: Number((subtotal + securityDeposits).toFixed(2)),
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0)
    },
    createdAt: cart.createdAt,
    updatedAt: cart.updatedAt
  };
};

const validateRentalDates = (product, start, end) => {
  if (product.type !== "RENTAL") {
    if (start || end) {
      throw new AppError("Rental dates are only allowed for rental products.", 400);
    }
    return;
  }

  if (!start || !end) {
    throw new AppError("Rental products require both rental dates.", 400);
  }

  const startDate = new Date(start);
  const endDate = new Date(end);

  if (
    Number.isNaN(startDate.getTime()) ||
    Number.isNaN(endDate.getTime()) ||
    endDate < startDate
  ) {
    throw new AppError("Invalid rental dates.", 400);
  }

  if (
    (product.rentalAvailableFrom && startDate < product.rentalAvailableFrom) ||
    (product.rentalAvailableTo && endDate > product.rentalAvailableTo)
  ) {
    throw new AppError("Selected dates are outside the product's rental availability.", 400);
  }
};

export const getCart = async (userId) => {
  const cart = await getOrCreateCart(userId);
  return calculateCart(cart);
};

export const addCartItem = async (userId, data) => {
  const variant = await prisma.productVariant.findUnique({
    where: { id: data.variantId },
    include: {
      product: {
        include: { category: true }
      }
    }
  });

  if (!variant || variant.product.status !== "ACTIVE" || !variant.product.category.isActive) {
    throw new AppError("Active product variant not found.", 404);
  }

  if (!variant.isAvailable || variant.stockQuantity < 1) {
    throw new AppError("This product variant is out of stock.", 400);
  }

  validateRentalDates(
    variant.product,
    data.rentalStartDate,
    data.rentalEndDate
  );

  const cart = await getOrCreateCart(userId);
  const existing = cart.items.find(item => item.variantId === data.variantId);
  const newQuantity = (existing?.quantity ?? 0) + data.quantity;

  if (newQuantity > variant.stockQuantity) {
    throw new AppError("Requested quantity exceeds available stock.", 400);
  }

  await prisma.cartItem.upsert({
    where: {
      cartId_variantId: {
        cartId: cart.id,
        variantId: data.variantId
      }
    },
    create: {
      cartId: cart.id,
      variantId: data.variantId,
      quantity: data.quantity,
      rentalStartDate: data.rentalStartDate ? new Date(data.rentalStartDate) : null,
      rentalEndDate: data.rentalEndDate ? new Date(data.rentalEndDate) : null
    },
    update: {
      quantity: newQuantity,
      rentalStartDate: data.rentalStartDate ? new Date(data.rentalStartDate) : null,
      rentalEndDate: data.rentalEndDate ? new Date(data.rentalEndDate) : null
    }
  });

  return getCart(userId);
};

export const updateCartItem = async (userId, itemId, data) => {
  const item = await prisma.cartItem.findFirst({
    where: {
      id: itemId,
      cart: { userId }
    },
    include: {
      variant: {
        include: {
          product: {
            include: { category: true }
          }
        }
      }
    }
  });

  if (!item) {
    throw new AppError("Cart item not found.", 404);
  }

  if (item.variant.product.status !== "ACTIVE" || !item.variant.product.category.isActive) {
    throw new AppError("This product is no longer available.", 400);
  }

  const quantity = data.quantity ?? item.quantity;

  if (
    !item.variant.isAvailable ||
    quantity > item.variant.stockQuantity
  ) {
    throw new AppError("Requested quantity exceeds available stock.", 400);
  }

  const start = data.rentalStartDate !== undefined
    ? data.rentalStartDate
    : item.rentalStartDate;

  const end = data.rentalEndDate !== undefined
    ? data.rentalEndDate
    : item.rentalEndDate;

  validateRentalDates(item.variant.product, start, end);

  await prisma.cartItem.update({
    where: { id: itemId },
    data: {
      quantity,
      rentalStartDate: start ? new Date(start) : null,
      rentalEndDate: end ? new Date(end) : null
    }
  });

  return getCart(userId);
};

export const removeCartItem = async (userId, itemId) => {
  const item = await prisma.cartItem.findFirst({
    where: { id: itemId, cart: { userId } },
    select: { id: true }
  });

  if (!item) {
    throw new AppError("Cart item not found.", 404);
  }

  await prisma.cartItem.delete({ where: { id: itemId } });
  return getCart(userId);
};

export const clearCart = async (userId) => {
  const cart = await getOrCreateCart(userId);
  await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
  return getCart(userId);
};

export const getWishlist = async (userId) =>
  prisma.wishlistItem.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      product: {
        include: {
          category: true,
          images: { orderBy: { position: "asc" } },
          variants: { orderBy: { sku: "asc" } }
        }
      }
    }
  });

export const addWishlistItem = async (userId, productId) => {
  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      status: "ACTIVE",
      category: { isActive: true }
    },
    select: { id: true }
  });

  if (!product) {
    throw new AppError("Active product not found.", 404);
  }

  return prisma.wishlistItem.upsert({
    where: {
      userId_productId: { userId, productId }
    },
    create: { userId, productId },
    update: {},
    include: { product: true }
  });
};

export const removeWishlistItem = async (userId, productId) => {
  const result = await prisma.wishlistItem.deleteMany({
    where: { userId, productId }
  });

  if (result.count === 0) {
    throw new AppError("Wishlist item not found.", 404);
  }

  return { productId };
};
