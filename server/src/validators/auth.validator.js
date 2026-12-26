import { z } from "zod";

export const registerSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().max(100).optional().default(""),
  email: z.string().trim().email().max(320),
  password: z
    .string()
    .min(8, "Password must contain at least 8 characters.")
    .refine(
      (password) => Buffer.byteLength(password, "utf8") <= 72,
      "Password must not exceed 72 bytes."
    )
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1)
});
