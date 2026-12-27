import { z } from "zod";

const categoryFields = {
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  imageUrl: z.string().url().max(2048).nullable().optional(),
  parentId: z.string().min(1).nullable().optional(),
  isActive: z.boolean().optional()
};

export const createCategorySchema = z.object({
  name: categoryFields.name,
  slug: categoryFields.slug,
  description: categoryFields.description,
  imageUrl: categoryFields.imageUrl,
  parentId: categoryFields.parentId,
  isActive: categoryFields.isActive
}).strict();

export const updateCategorySchema = z.object(categoryFields)
  .strict()
  .refine(data => Object.keys(data).length > 0, {
    message: "At least one category field is required."
  });
