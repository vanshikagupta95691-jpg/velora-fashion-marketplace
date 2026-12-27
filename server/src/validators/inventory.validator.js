import { z } from "zod";

export const updateStockSchema = z.object({
  stockQuantity: z.number().int().min(0).optional(),
  isAvailable: z.boolean().optional()
}).strict().refine(
  data => Object.keys(data).length > 0,
  { message: "Provide stock quantity or availability to update." }
).refine(
  data => !(data.isAvailable === true && data.stockQuantity === 0),
  { message: "A variant with zero stock cannot be marked available." }
);
