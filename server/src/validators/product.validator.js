import { z } from "zod";

const slugSchema = z.string()
  .trim()
  .min(2)
  .max(220)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const variantSchema = z.object({
  sku: z.string().trim().min(2).max(100),
  size: z.string().trim().max(50).nullable().optional(),
  color: z.string().trim().max(50).nullable().optional(),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullable().optional(),
  stockQuantity: z.number().int().min(0).default(0),
  isAvailable: z.boolean().optional()
}).strict().refine(
  data => !(data.isAvailable === true && data.stockQuantity === 0),
  {
    message: "A variant with zero stock cannot be available.",
    path: ["isAvailable"]
  }
);

const imageSchema = z.object({
  url: z.string().url().max(2048),
  altText: z.string().trim().max(255).nullable().optional(),
  position: z.number().int().min(0).default(0)
}).strict();

const productFields = {
  name: z.string().trim().min(2).max(200),
  slug: slugSchema.optional(),
  description: z.string().trim().min(10),
  brand: z.string().trim().max(100).nullable().optional(),
  type: z.enum(["NEW", "THRIFT", "RESALE", "RENTAL"]),
  status: z.enum(["DRAFT", "PENDING_APPROVAL", "ACTIVE", "REJECTED", "ARCHIVED"]).optional(),
  condition: z.enum(["NEW", "LIKE_NEW", "GOOD", "FAIR"]).nullable().optional(),
  price: z.number().positive(),
  compareAtPrice: z.number().positive().nullable().optional(),
  rentalPricePerDay: z.number().positive().nullable().optional(),
  securityDeposit: z.number().min(0).nullable().optional(),
  rentalAvailableFrom: z.string().datetime().nullable().optional(),
  rentalAvailableTo: z.string().datetime().nullable().optional(),
  itemReference: z.string().trim().max(100).nullable().optional(),
  categoryId: z.string().min(1),
  images: z.array(imageSchema).optional().default([]),
  variants: z.array(variantSchema).min(1)
};

export const createProductSchema = z.object(productFields)
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.compareAtPrice !== undefined &&
      data.compareAtPrice !== null &&
      data.compareAtPrice <= data.price
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["compareAtPrice"],
        message: "Compare-at price must be greater than the selling price."
      });
    }

    if (data.type === "RENTAL" && !data.rentalPricePerDay) {
      ctx.addIssue({
        code: "custom",
        path: ["rentalPricePerDay"],
        message: "Rental price per day is required for rental products."
      });
    }

    if (data.type !== "RENTAL" && data.rentalPricePerDay != null) {
      ctx.addIssue({
        code: "custom",
        path: ["rentalPricePerDay"],
        message: "Rental price is only allowed for rental products."
      });
    }

    if (data.type === "THRIFT" || data.type === "RESALE") {
      if (!data.condition || data.condition === "NEW") {
        ctx.addIssue({
          code: "custom",
          path: ["condition"],
          message: "Thrift and resale products require a used-item condition."
        });
      }
    }

    if (data.type === "NEW" && data.condition && data.condition !== "NEW") {
      ctx.addIssue({
        code: "custom",
        path: ["condition"],
        message: "New products must have NEW condition."
      });
    }

    const from = data.rentalAvailableFrom;
    const to = data.rentalAvailableTo;

    if ((from && !to) || (!from && to)) {
      ctx.addIssue({
        code: "custom",
        path: ["rentalAvailableTo"],
        message: "Both rental availability dates must be provided together."
      });
    }

    if (from && to && new Date(to) < new Date(from)) {
      ctx.addIssue({
        code: "custom",
        path: ["rentalAvailableTo"],
        message: "Rental end date cannot be before the start date."
      });
    }
  });

export const updateProductSchema = z.object({
  name: productFields.name.optional(),
  slug: productFields.slug,
  description: productFields.description.optional(),
  brand: productFields.brand,
  type: productFields.type.optional(),
  status: productFields.status,
  condition: productFields.condition,
  price: productFields.price.optional(),
  compareAtPrice: productFields.compareAtPrice,
  rentalPricePerDay: productFields.rentalPricePerDay,
  securityDeposit: productFields.securityDeposit,
  rentalAvailableFrom: productFields.rentalAvailableFrom,
  rentalAvailableTo: productFields.rentalAvailableTo,
  itemReference: productFields.itemReference,
  categoryId: productFields.categoryId.optional()
}).strict().refine(
  data => Object.keys(data).length > 0,
  { message: "At least one product field is required." }
);

export const listProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  type: z.enum(["NEW", "THRIFT", "RESALE", "RENTAL"]).optional(),
  categoryId: z.string().min(1).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  sort: z.enum(["newest", "oldest", "price_low", "price_high"]).default("newest")
}).strict();
