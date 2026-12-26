import { z } from "zod";

export const updateProfileSchema = z.object({
  firstName: z.string().trim().min(1).max(100).optional(),
  lastName: z.string().trim().max(100).optional()
}).strict().refine(
  data => Object.keys(data).length > 0,
  "At least one profile field is required."
);
