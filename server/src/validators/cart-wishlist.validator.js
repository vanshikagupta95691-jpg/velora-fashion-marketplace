import { z } from "zod";

export const addCartItemSchema = z.object({
  variantId: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(99).default(1),
  rentalStartDate: z.string().datetime().optional(),
  rentalEndDate: z.string().datetime().optional()
}).strict().refine(
  data => Boolean(data.rentalStartDate) === Boolean(data.rentalEndDate),
  { message: "Both rental dates must be provided together." }
);

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(99).optional(),
  rentalStartDate: z.string().datetime().optional(),
  rentalEndDate: z.string().datetime().optional()
}).strict().refine(
  data => Object.keys(data).length > 0,
  { message: "At least one cart item field is required." }
).refine(
  data => Boolean(data.rentalStartDate) === Boolean(data.rentalEndDate) ||
    (data.rentalStartDate === undefined && data.rentalEndDate === undefined),
  { message: "Both rental dates must be provided together." }
);
