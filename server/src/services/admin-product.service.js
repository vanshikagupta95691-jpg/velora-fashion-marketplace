import { prisma } from "../config/prisma.js";
import AppError from "../utils/AppError.js";

const adminProductInclude = {
  category: {
    select: { id: true, name: true, slug: true }
  },
  images: { orderBy: { position: "asc" } },
  variants: { orderBy: { sku: "asc" } },
  createdBy: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true
    }
  }
};

export const listPendingProducts = async () => {
  return prisma.product.findMany({
    where: { status: "PENDING_APPROVAL" },
    include: adminProductInclude,
    orderBy: { createdAt: "asc" }
  });
};

const reviewProduct = async (id, status) => {
  const existing = await prisma.product.findUnique({
    where: { id },
    select: { id: true, status: true }
  });

  if (!existing) {
    throw new AppError("Product listing not found.", 404);
  }

  if (existing.status !== "PENDING_APPROVAL") {
    throw new AppError(
      "Only pending listings can be approved or rejected.",
      409
    );
  }

  const result = await prisma.product.updateMany({
    where: {
      id,
      status: "PENDING_APPROVAL"
    },
    data: { status }
  });

  if (result.count !== 1) {
    throw new AppError(
      "This listing has already been reviewed. Refresh and try again.",
      409
    );
  }

  return prisma.product.findUnique({
    where: { id },
    include: adminProductInclude
  });
};

export const approveProduct = async (id) => {
  return reviewProduct(id, "ACTIVE");
};

export const rejectProduct = async (id) => {
  return reviewProduct(id, "REJECTED");
};
