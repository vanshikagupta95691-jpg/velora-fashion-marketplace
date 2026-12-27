import { prisma } from "../config/prisma.js";
import AppError from "../utils/AppError.js";

const ensureProduct = async (productId) => {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true }
  });

  if (!product) {
    throw new AppError("Product not found.", 404);
  }
};

const handleDatabaseError = (error) => {
  if (error.code === "P2002") {
    throw new AppError("This SKU is already in use.", 409);
  }

  throw error;
};

export const addProductImage = async (productId, data) => {
  await ensureProduct(productId);

  return prisma.productImage.create({
    data: {
      ...data,
      productId
    }
  });
};

export const removeProductImage = async (productId, imageId) => {
  const image = await prisma.productImage.findFirst({
    where: { id: imageId, productId }
  });

  if (!image) {
    throw new AppError("Product image not found.", 404);
  }

  await prisma.productImage.delete({
    where: { id: imageId }
  });

  return { id: imageId };
};

export const addProductVariant = async (productId, data) => {
  await ensureProduct(productId);

  const stockQuantity = data.stockQuantity ?? 0;

  if (data.isAvailable === true && stockQuantity === 0) {
    throw new AppError("A variant with zero stock cannot be available.", 400);
  }

  try {
    return await prisma.productVariant.create({
      data: {
        ...data,
        productId,
        isAvailable: data.isAvailable ?? stockQuantity > 0
      }
    });
  } catch (error) {
    handleDatabaseError(error);
  }
};

export const editProductVariant = async (productId, variantId, data) => {
  const variant = await prisma.productVariant.findFirst({
    where: { id: variantId, productId }
  });

  if (!variant) {
    throw new AppError("Product variant not found.", 404);
  }

  try {
    return await prisma.productVariant.update({
      where: { id: variantId },
      data
    });
  } catch (error) {
    handleDatabaseError(error);
  }
};

export const removeProductVariant = async (productId, variantId) => {
  const variant = await prisma.productVariant.findFirst({
    where: { id: variantId, productId }
  });

  if (!variant) {
    throw new AppError("Product variant not found.", 404);
  }

  const variantCount = await prisma.productVariant.count({
    where: { productId }
  });

  if (variantCount <= 1) {
    throw new AppError("A product must have at least one variant.", 400);
  }

  await prisma.productVariant.delete({
    where: { id: variantId }
  });

  return { id: variantId };
};
