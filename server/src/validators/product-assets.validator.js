import { z } from "zod";

export const createProductImageSchema = z.object({
  url: z.string().url().max(2048),
  altText: z.string().trim().max(255).nullable().optional(),
  position: z.number().int().min(0).default(0)
}).strict();

export const createVariantSchema = z.object({
  sku: z.string().trim().min(2).max(100),
  size: z.string().trim().max(50).nullable().optional(),
  color: z.string().trim().max(50).nullable().optional(),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullable().optional(),
  stockQuantity: z.number().int().min(0).default(0),
  isAvailable: z.boolean().optional()
}).strict().refine(
  data => !(data.isAvailable === true && data.stockQuantity === 0),
  { message: "A variant with zero stock cannot be available." }
);

export const updateVariantSchema = z.object({
  sku: z.string().trim().min(2).max(100).optional(),
  size: z.string().trim().max(50).nullable().optional(),
  color: z.string().trim().max(50).nullable().optional(),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullable().optional()
}).strict().refine(
  data => Object.keys(data).length > 0,
  { message: "At least one variant field is required." }
);
