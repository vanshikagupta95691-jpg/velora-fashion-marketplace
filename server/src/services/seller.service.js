import { prisma } from "../config/prisma.js";
import AppError from "../utils/AppError.js";
import {
  createProduct as createProductService,
  updateProduct as updateProductService
} from "./product.service.js";

const productInclude = {
  category: {
    select: { id: true, name: true, slug: true }
  },
  images: { orderBy: { position: "asc" } },
  variants: { orderBy: { sku: "asc" } }
};

export const createSellerProduct = async (data, userId) => {
  return createProductService(
    { ...data, status: "PENDING_APPROVAL" },
    userId
  );
};

export const listSellerProducts = async (userId) => {
  return prisma.product.findMany({
    where: { createdById: userId },
    include: productInclude,
    orderBy: { createdAt: "desc" }
  });
};

export const updateSellerProduct = async (id, data, userId) => {
  const existing = await prisma.product.findFirst({
    where: { id, createdById: userId }
  });

  if (!existing) {
    throw new AppError("Your product listing was not found.", 404);
  }

  if (!["DRAFT", "REJECTED"].includes(existing.status)) {
    throw new AppError(
      "Only draft or rejected listings can be edited. Contact an administrator for other changes.",
      403
    );
  }

  return updateProductService(id, {
    ...data,
    status: "PENDING_APPROVAL"
  });
};

export const archiveSellerProduct = async (id, userId) => {
  const existing = await prisma.product.findFirst({
    where: { id, createdById: userId }
  });

  if (!existing) {
    throw new AppError("Your product listing was not found.", 404);
  }

  if (existing.status === "ACTIVE") {
    throw new AppError(
      "Active listings cannot be archived through seller controls.",
      403
    );
  }

  return prisma.product.update({
    where: { id },
    data: { status: "ARCHIVED" },
    include: productInclude
  });
};
