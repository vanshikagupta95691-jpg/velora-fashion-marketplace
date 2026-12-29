import { z } from "zod";
import {
  createProductSchema,
  updateProductSchema
} from "./product.validator.js";

export const sellerCreateProductSchema =
  createProductSchema.safeExtend({ status: z.never().optional() });

export const sellerUpdateProductSchema =
  updateProductSchema.safeExtend({ status: z.never().optional() });
