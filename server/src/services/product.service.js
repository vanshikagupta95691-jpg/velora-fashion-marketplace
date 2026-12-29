import { prisma } from "../config/prisma.js";
import AppError from "../utils/AppError.js";

const productInclude = {
  category: {
    select: {
      id: true,
      name: true,
      slug: true
    }
  },
  images: {
    orderBy: { position: "asc" }
  },
  variants: {
    orderBy: { sku: "asc" }
  }
};

const createSlug = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const handleDatabaseError = (error) => {
  if (error.code === "P2002") {
    throw new AppError("A product with this slug, SKU or item reference already exists.", 409);
  }

  if (error.code === "P2003") {
    throw new AppError("The selected category or user does not exist.", 400);
  }

  throw error;
};

export const createProduct = async (data, userId) => {
  const category = await prisma.category.findFirst({
    where: {
      id: data.categoryId,
      isActive: true
    }
  });

  if (!category) {
    throw new AppError("Active category not found.", 404);
  }

  const { images, variants, ...productData } = data;

  try {
    return await prisma.product.create({
      data: {
        ...productData,
        slug: productData.slug || createSlug(productData.name),
        createdById: userId,
        rentalAvailableFrom: productData.rentalAvailableFrom
          ? new Date(productData.rentalAvailableFrom)
          : null,
        rentalAvailableTo: productData.rentalAvailableTo
          ? new Date(productData.rentalAvailableTo)
          : null,
        images: {
          create: images
        },
        variants: {
          create: variants.map(variant => ({
            ...variant,
            isAvailable: variant.isAvailable ?? variant.stockQuantity > 0
          }))
        }
      },
      include: productInclude
    });
  } catch (error) {
    handleDatabaseError(error);
  }
};

export const listProducts = async ({
  page = 1,
  limit = 12,
  type,
  categoryId,
  search,
  sort = "newest"
} = {}) => {
  const currentPage = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(limit) || 12));

  const where = {
    status: "ACTIVE",
    category: {
      isActive: true
    }
  };

  if (type) where.type = type;
  if (categoryId) where.categoryId = categoryId;

  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { brand: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } }
    ];
  }

  const orderBy = {
    newest: { createdAt: "desc" },
    oldest: { createdAt: "asc" },
    price_low: { price: "asc" },
    price_high: { price: "desc" }
  }[sort] || { createdAt: "desc" };

  const [products, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      include: productInclude,
      orderBy,
      skip: (currentPage - 1) * pageSize,
      take: pageSize
    }),
    prisma.product.count({ where })
  ]);

  return {
    products,
    pagination: {
      page: currentPage,
      limit: pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    }
  };
};

export const getProduct = async (identifier) => {
  const product = await prisma.product.findFirst({
    where: {
      OR: [
        { id: identifier },
        { slug: identifier }
      ],
      status: "ACTIVE",
      category: {
        isActive: true
      }
    },
    include: productInclude
  });

  if (!product) {
    throw new AppError("Product not found.", 404);
  }

  return product;
};

export const updateProduct = async (id, data) => {
  const existing = await prisma.product.findUnique({
    where: { id },
    include: { category: true }
  });

  if (!existing) {
    throw new AppError("Product not found.", 404);
  }

  const merged = { ...existing, ...data };

  if (
    merged.compareAtPrice != null &&
    Number(merged.compareAtPrice) <= Number(merged.price)
  ) {
    throw new AppError("Compare-at price must be greater than the selling price.", 400);
  }

  if (merged.type === "RENTAL" && !merged.rentalPricePerDay) {
    throw new AppError("Rental price per day is required for rental products.", 400);
  }

  if (merged.type !== "RENTAL" && merged.rentalPricePerDay != null) {
    throw new AppError("Rental price is only allowed for rental products.", 400);
  }

  if (
    ["THRIFT", "RESALE"].includes(merged.type) &&
    (!merged.condition || merged.condition === "NEW")
  ) {
    throw new AppError("Thrift and resale products require a used-item condition.", 400);
  }

  if (merged.type === "NEW" && merged.condition && merged.condition !== "NEW") {
    throw new AppError("New products must have NEW condition.", 400);
  }

  if (
    (merged.rentalAvailableFrom && !merged.rentalAvailableTo) ||
    (!merged.rentalAvailableFrom && merged.rentalAvailableTo)
  ) {
    throw new AppError("Both rental availability dates must be provided together.", 400);
  }

  if (
    merged.rentalAvailableFrom &&
    merged.rentalAvailableTo &&
    new Date(merged.rentalAvailableTo) < new Date(merged.rentalAvailableFrom)
  ) {
    throw new AppError("Rental end date cannot be before the start date.", 400);
  }

  if (data.categoryId) {
    const category = await prisma.category.findFirst({
      where: {
        id: data.categoryId,
        isActive: true
      }
    });

    if (!category) {
      throw new AppError("Active category not found.", 404);
    }
  }

  const updateData = { ...data };

  if (data.name && !data.slug) {
    updateData.slug = createSlug(data.name);
  }

  if (data.rentalAvailableFrom !== undefined) {
    updateData.rentalAvailableFrom = data.rentalAvailableFrom
      ? new Date(data.rentalAvailableFrom)
      : null;
  }

  if (data.rentalAvailableTo !== undefined) {
    updateData.rentalAvailableTo = data.rentalAvailableTo
      ? new Date(data.rentalAvailableTo)
      : null;
  }

  try {
    return await prisma.product.update({
      where: { id },
      data: updateData,
      include: productInclude
    });
  } catch (error) {
    handleDatabaseError(error);
  }
};

export const deleteProduct = async (id) => {
  const product = await prisma.product.findUnique({
    where: { id },
    select: { id: true, status: true }
  });

  if (!product) {
    throw new AppError("Product not found.", 404);
  }

  return prisma.product.update({
    where: { id },
    data: { status: "ARCHIVED" },
    select: { id: true, status: true }
  });
};
