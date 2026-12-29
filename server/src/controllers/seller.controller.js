import {
  sellerCreateProductSchema,
  sellerUpdateProductSchema
} from "../validators/seller.validator.js";

import {
  createSellerProduct,
  listSellerProducts,
  updateSellerProduct,
  archiveSellerProduct
} from "../services/seller.service.js";

const validate = (schema, data) => {
  const result = schema.safeParse(data);

  if (!result.success) {
    return {
      success: false,
      errors: result.error.issues.map(issue => ({
        field: issue.path.join("."),
        message: issue.message
      }))
    };
  }

  return { success: true, data: result.data };
};

export const createSellerListing = async (req, res, next) => {
  try {
    const validation = validate(sellerCreateProductSchema, req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid listing details.",
        errors: validation.errors
      });
    }

    const product = await createSellerProduct(
      validation.data,
      req.user.id
    );

    return res.status(201).json({
      success: true,
      message: "Listing submitted for admin approval.",
      product
    });
  } catch (error) {
    next(error);
  }
};

export const getSellerListings = async (req, res, next) => {
  try {
    const products = await listSellerProducts(req.user.id);

    return res.status(200).json({
      success: true,
      count: products.length,
      products
    });
  } catch (error) {
    next(error);
  }
};

export const editSellerListing = async (req, res, next) => {
  try {
    const validation = validate(sellerUpdateProductSchema, req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid listing update details.",
        errors: validation.errors
      });
    }

    const product = await updateSellerProduct(
      req.params.id,
      validation.data,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message: "Listing updated and submitted for approval.",
      product
    });
  } catch (error) {
    next(error);
  }
};

export const archiveSellerListing = async (req, res, next) => {
  try {
    const product = await archiveSellerProduct(
      req.params.id,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message: "Listing archived successfully.",
      product
    });
  } catch (error) {
    next(error);
  }
};
