import { prisma } from "../config/prisma.js";
import AppError from "../utils/AppError.js";

const categorySelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  imageUrl: true,
  isActive: true,
  parentId: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      products: true,
      children: true
    }
  }
};

const makeSlug = value =>
  value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const handleDatabaseError = error => {
  if (error.code === "P2002") {
    throw new AppError("A category with this name or slug already exists.", 409);
  }

  if (error.code === "P2003") {
    throw new AppError("This category is currently being used and cannot be changed.", 409);
  }

  throw error;
};

export const listCategories = async () => {
  return prisma.category.findMany({
    where: {
      isActive: true,
      parentId: null
    },
    select: {
      ...categorySelect,
      children: {
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: categorySelect
      }
    },
    orderBy: { name: "asc" }
  });
};

export const getCategory = async identifier => {
  const category = await prisma.category.findFirst({
    where: {
      OR: [{ id: identifier }, { slug: identifier }],
      isActive: true
    },
    select: {
      ...categorySelect,
      parent: {
        select: { id: true, name: true, slug: true }
      },
      children: {
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: categorySelect
      }
    }
  });

  if (!category) {
    throw new AppError("Category not found.", 404);
  }

  return category;
};

export const createCategory = async data => {
  const slug = data.slug || makeSlug(data.name);

  if (!slug) {
    throw new AppError("A valid category name is required.", 400);
  }

  if (data.parentId) {
    const parent = await prisma.category.findUnique({
      where: { id: data.parentId },
      select: { id: true, isActive: true }
    });

    if (!parent || !parent.isActive) {
      throw new AppError("The parent category does not exist or is inactive.", 400);
    }
  }

  try {
    return await prisma.category.create({
      data: { ...data, slug },
      select: categorySelect
    });
  } catch (error) {
    handleDatabaseError(error);
  }
};

export const updateCategory = async (id, data) => {
  const existing = await prisma.category.findUnique({ where: { id } });

  if (!existing) {
    throw new AppError("Category not found.", 404);
  }

  if (data.parentId === id) {
    throw new AppError("A category cannot be its own parent.", 400);
  }

  if (data.parentId) {
    let currentId = data.parentId;
    const visited = new Set();

    while (currentId) {
      if (currentId === id) {
        throw new AppError("A category cannot be moved inside its own subcategory.", 400);
      }

      if (visited.has(currentId)) {
        throw new AppError("Invalid category hierarchy.", 400);
      }

      visited.add(currentId);

      const parent = await prisma.category.findUnique({
        where: { id: currentId },
        select: { id: true, parentId: true, isActive: true }
      });

      if (!parent || !parent.isActive) {
        throw new AppError("The selected parent category does not exist or is inactive.", 400);
      }

      currentId = parent.parentId;
    }
  }

  const updateData = { ...data };

  if (data.name && !data.slug) {
    updateData.slug = makeSlug(data.name);
  }

  try {
    return await prisma.category.update({
      where: { id },
      data: updateData,
      select: categorySelect
    });
  } catch (error) {
    handleDatabaseError(error);
  }
};

export const deleteCategory = async id => {
  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          products: true,
          children: true
        }
      }
    }
  });

  if (!category) {
    throw new AppError("Category not found.", 404);
  }

  if (category._count.products > 0 || category._count.children > 0) {
    throw new AppError(
      "This category has products or subcategories. Remove or reassign them before deleting it.",
      409
    );
  }

  await prisma.category.delete({ where: { id } });

  return { id };
};
