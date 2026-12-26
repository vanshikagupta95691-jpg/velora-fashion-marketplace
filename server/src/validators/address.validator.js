import { z } from "zod";

export const createAddressSchema = z.object({
  label: z.enum(["HOME", "WORK", "OTHER"]).default("HOME"),
  fullName: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(7).max(20),
  addressLine1: z.string().trim().min(1).max(255),
  addressLine2: z.string().trim().max(255).optional(),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().min(1).max(100).default("India"),
  isDefault: z.boolean().default(false)
}).strict();

export const updateAddressSchema = z.object({
  label: z.enum(["HOME", "WORK", "OTHER"]).optional(),
  fullName: z.string().trim().min(1).max(100).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  addressLine1: z.string().trim().min(1).max(255).optional(),
  addressLine2: z.string().trim().max(255).optional(),
  city: z.string().trim().min(1).max(100).optional(),
  state: z.string().trim().min(1).max(100).optional(),
  postalCode: z.string().trim().min(3).max(20).optional(),
  country: z.string().trim().min(1).max(100).optional(),
  isDefault: z.boolean().optional()
}).strict().refine(
  data => Object.keys(data).length > 0,
  { message: "At least one address field is required." }
);
