import crypto from "node:crypto";
import { prisma } from "../config/prisma.js";
import AppError from "../utils/AppError.js";

const toCents = value => {
  const amount = String(value);
  const match = amount.match(/^(-?)(\d+)(?:\.(\d{1,2}))?$/);

  if (!match) {
    throw new AppError("Invalid product price.", 400);
  }

  const cents = Number(match[2]) * 100 +
    Number((match[3] || "").padEnd(2, "0"));

  return match[1] === "-" ? -cents : cents;
};

const toAmount = cents => (cents / 100).toFixed(2);

const makeOrderNumber = () =>
  `VEL-${Date.now()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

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

const orderInclude = {
  items: true
};

export const createOrder = async (userId, addressId) => {
  try {
    return await prisma.$transaction(async tx => {
      const address = await tx.address.findFirst({
        where: { id: addressId, userId }
      });

      if (!address) {
        throw new AppError("Delivery address not found.", 404);
      }

      const cart = await tx.cart.findUnique({
        where: { userId },
        include: {
          items: {
            include: {
              variant: {
                include: {
                  product: {
                    include: {
                      category: true,
                      images: {
                        orderBy: { position: "asc" },
                        take: 1
                      }
                    }
                  }
                }
              }
            }
          }
        }
      });

      if (!cart || cart.items.length === 0) {
        throw new AppError("Your cart is empty.", 400);
      }

      let subtotalCents = 0;
      let securityDepositCents = 0;
      const orderItems = [];

      for (const cartItem of cart.items) {
        const variant = cartItem.variant;
        const product = variant.product;

        if (
          product.status !== "ACTIVE" ||
          !product.category.isActive ||
          !variant.isAvailable
        ) {
          throw new AppError(
            `${product.name} is no longer available.`,
            400
          );
        }

        const isRental = product.type === "RENTAL";

        if (!isRental) {
          const stockUpdate = await tx.productVariant.updateMany({
            where: {
              id: variant.id,
              isAvailable: true,
              stockQuantity: { gte: cartItem.quantity }
            },
            data: {
              stockQuantity: { decrement: cartItem.quantity }
            }
          });

          if (stockUpdate.count !== 1) {
            throw new AppError(
              `Insufficient stock for ${product.name}.`,
              409
            );
          }

          const remainingVariant = await tx.productVariant.findUnique({
            where: { id: variant.id },
            select: { stockQuantity: true }
          });

          if (remainingVariant.stockQuantity === 0) {
            await tx.productVariant.update({
              where: { id: variant.id },
              data: { isAvailable: false }
            });
          }
        }
        let unitPriceCents;
        let rentalDays = 0;

        if (isRental) {
          if (!cartItem.rentalStartDate || !cartItem.rentalEndDate) {
            throw new AppError(
              `Rental dates are missing for ${product.name}.`,
              400
            );
          }

          rentalDays = rentalDaysBetween(
            cartItem.rentalStartDate,
            cartItem.rentalEndDate
          );

          if (rentalDays < 1) {
            throw new AppError("Invalid rental dates.", 400);
          }

          if (
            (product.rentalAvailableFrom &&
              cartItem.rentalStartDate < product.rentalAvailableFrom) ||
            (product.rentalAvailableTo &&
              cartItem.rentalEndDate > product.rentalAvailableTo)
          ) {
            throw new AppError(
              `Rental dates are no longer available for ${product.name}.`,
              400
            );
          }

          await tx.productVariant.update({
            where: { id: variant.id },
            data: { updatedAt: new Date() }
          });

          const overlappingBookings = await tx.orderItem.findMany({
            where: {
              variantId: variant.id,
              rentalStartDate: { lte: cartItem.rentalEndDate },
              rentalEndDate: { gte: cartItem.rentalStartDate },
              order: {
                status: {
                  in: [
                    "PENDING_PAYMENT",
                    "CONFIRMED",
                    "PROCESSING",
                    "SHIPPED",
                    "DELIVERED"
                  ]
                }
              }
            },
            select: { quantity: true }
          });

          const alreadyBooked = overlappingBookings.reduce(
            (total, booking) => total + booking.quantity,
            0
          );

          if (alreadyBooked + cartItem.quantity > variant.stockQuantity) {
            throw new AppError(
              `Not enough rental units available for the selected dates: ${product.name}.`,
              409
            );
          }

          unitPriceCents = toCents(product.rentalPricePerDay);
        } else {
          unitPriceCents = toCents(product.price);
        }

        const lineTotalCents =
          unitPriceCents * cartItem.quantity * (isRental ? rentalDays : 1);

        const depositCents = isRental
          ? toCents(product.securityDeposit ?? "0") * cartItem.quantity
          : 0;

        subtotalCents += lineTotalCents;
        securityDepositCents += depositCents;

        orderItems.push({
          productId: product.id,
          variantId: variant.id,
          productName: product.name,
          productType: product.type,
          sku: variant.sku,
          size: variant.size,
          color: variant.color,
          imageUrl: product.images[0]?.url ?? null,
          unitPrice: toAmount(unitPriceCents),
          quantity: cartItem.quantity,
          rentalStartDate: cartItem.rentalStartDate,
          rentalEndDate: cartItem.rentalEndDate,
          rentalDays,
          lineTotal: toAmount(lineTotalCents),
          securityDeposit: toAmount(depositCents)
        });
      }

      const shippingCents = 0;
      const taxCents = 0;
      const discountCents = 0;
      const totalCents =
        subtotalCents +
        shippingCents +
        taxCents -
        discountCents +
        securityDepositCents;

      const order = await tx.order.create({
        data: {
          orderNumber: makeOrderNumber(),
          userId,
          status: "PENDING_PAYMENT",
          fullName: address.fullName,
          phone: address.phone,
          addressLine1: address.addressLine1,
          addressLine2: address.addressLine2,
          city: address.city,
          state: address.state,
          postalCode: address.postalCode,
          country: address.country,
          subtotal: toAmount(subtotalCents),
          shippingCost: toAmount(shippingCents),
          taxAmount: toAmount(taxCents),
          discountAmount: toAmount(discountCents),
          securityDeposit: toAmount(securityDepositCents),
          totalAmount: toAmount(totalCents),
          items: {
            create: orderItems
          }
        },
        include: orderInclude
      });

      await tx.cartItem.deleteMany({
        where: { cartId: cart.id }
      });

      return order;
    }, {
      isolationLevel: "Serializable",
      maxWait: 5000,
      timeout: 15000
    });
  } catch (error) {
    if (error instanceof AppError) throw error;

    if (error.code === "P2034") {
      throw new AppError(
        "Inventory changed during checkout. Please try again.",
        409
      );
    }

    throw error;
  }
};

export const expireUnpaidOrders = async () => {
  const cutoff = new Date(Date.now() - 30 * 60 * 1000);

  const candidates = await prisma.order.findMany({
    where: {
      status: "PENDING_PAYMENT",
      createdAt: { lte: cutoff }
    },
    select: { id: true }
  });

  let expiredCount = 0;

  for (const candidate of candidates) {
    const expired = await prisma.$transaction(async tx => {
      const order = await tx.order.findUnique({
        where: { id: candidate.id },
        include: { items: true }
      });

      if (!order || order.status !== "PENDING_PAYMENT") {
        return false;
      }

      const updated = await tx.order.updateMany({
        where: {
          id: order.id,
          status: "PENDING_PAYMENT",
          createdAt: { lte: cutoff }
        },
        data: { status: "CANCELLED" }
      });

      if (updated.count !== 1) {
        return false;
      }

      await tx.payment.updateMany({
        where: {
          orderId: order.id,
          status: "CREATED"
        },
        data: {
          status: "FAILED",
          failureReason: "Order expired before payment completed."
        }
      });

      for (const item of order.items) {
        const variant = await tx.productVariant.findUnique({
          where: { id: item.variantId },
          include: {
            product: {
              include: { category: true }
            }
          }
        });

        if (variant && item.productType !== "RENTAL") {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: {
              stockQuantity: { increment: item.quantity },
              isAvailable:
                variant.product.status === "ACTIVE" &&
                variant.product.category.isActive
            }
          });
        }
      }

      return true;
    }, {
      isolationLevel: "Serializable"
    });

    if (expired) expiredCount += 1;
  }

  return expiredCount;
};

export const listOrders = async userId =>
  prisma.order.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      items: true
    }
  });

export const getOrder = async (userId, orderId) => {
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      userId
    },
    include: orderInclude
  });

  if (!order) {
    throw new AppError("Order not found.", 404);
  }

  return order;
};

export const cancelOrder = async (userId, orderId) =>
  prisma.$transaction(async tx => {
    const order = await tx.order.findFirst({
      where: { id: orderId, userId },
      include: { items: true }
    });

    if (!order) {
      throw new AppError("Order not found.", 404);
    }

    if (order.status !== "PENDING_PAYMENT") {
      throw new AppError(
        "Only orders awaiting payment can currently be cancelled.",
        400
      );
    }

    const updated = await tx.order.updateMany({
      where: {
        id: orderId,
        userId,
        status: "PENDING_PAYMENT"
      },
      data: { status: "CANCELLED" }
    });

    if (updated.count !== 1) {
      throw new AppError("Order status changed. Please refresh.", 409);
    }

    await tx.payment.updateMany({
      where: {
        orderId: order.id,
        status: "CREATED"
      },
      data: {
        status: "FAILED",
        failureReason: "Order cancelled before payment completed."
      }
    });

    for (const item of order.items) {
      const variant = await tx.productVariant.findUnique({
        where: { id: item.variantId },
        include: {
          product: {
            include: { category: true }
          }
        }
      });

      if (variant && item.productType !== "RENTAL") {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: {
            stockQuantity: { increment: item.quantity },
            isAvailable:
              variant.product.status === "ACTIVE" &&
              variant.product.category.isActive
          }
        });
      }
    }

    return tx.order.findUnique({
      where: { id: orderId },
      include: orderInclude
    });
  }, {
    isolationLevel: "Serializable"
  });
