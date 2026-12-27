import {
  createProductImageSchema,
  createVariantSchema,
  updateVariantSchema
} from "../validators/product-assets.validator.js";

import {
  addProductImage,
  removeProductImage,
  addProductVariant,
  editProductVariant,
  removeProductVariant
} from "../services/product-assets.service.js";

const run = async (req, res, next, schema, service, message) => {
  try {
    const validation = schema
      ? schema.safeParse(req.body)
      : { success: true, data: {} };

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid request details.",
        errors: validation.error.issues.map(issue => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    const result = await service(req, validation.data);

    return res.status(200).json({
      success: true,
      message,
      result
    });
  } catch (error) {
    next(error);
  }
};

export const createImage = (req, res, next) =>
  run(req, res, next, createProductImageSchema,
    (request, data) => addProductImage(request.params.productId, data),
    "Product image added successfully.");

export const deleteImage = (req, res, next) =>
  run(req, res, next, null,
    request => removeProductImage(request.params.productId, request.params.imageId),
    "Product image deleted successfully.");

export const createVariant = (req, res, next) =>
  run(req, res, next, createVariantSchema,
    (request, data) => addProductVariant(request.params.productId, data),
    "Product variant added successfully.");

export const updateVariant = (req, res, next) =>
  run(req, res, next, updateVariantSchema,
    (request, data) => editProductVariant(request.params.productId, request.params.variantId, data),
    "Product variant updated successfully.");

export const deleteVariant = (req, res, next) =>
  run(req, res, next, null,
    request => removeProductVariant(request.params.productId, request.params.variantId),
    "Product variant deleted successfully.");
