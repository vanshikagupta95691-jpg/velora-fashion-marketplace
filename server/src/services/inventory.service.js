import { prisma } from "../config/prisma.js";
import AppError from "../utils/AppError.js";

export const updateVariantStock = async (productId, variantId, data) => {
  const variant = await prisma.productVariant.findFirst({
    where: {
      id: variantId,
      productId
    }
  });

  if (!variant) {
    throw new AppError("Product variant not found.", 404);
  }

  const stockQuantity = data.stockQuantity ?? variant.stockQuantity;

  const isAvailable = data.isAvailable ??
    (data.stockQuantity !== undefined
      ? stockQuantity > 0
      : variant.isAvailable);

  if (isAvailable && stockQuantity === 0) {
    throw new AppError("A variant with zero stock cannot be marked available.", 400);
  }

  return prisma.productVariant.update({
    where: { id: variantId },
    data: {
      stockQuantity,
      isAvailable
    },
    select: {
      id: true,
      productId: true,
      sku: true,
      size: true,
      color: true,
      stockQuantity: true,
      isAvailable: true,
      updatedAt: true
    }
  });
};
