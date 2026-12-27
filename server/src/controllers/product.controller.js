import {
  createProductSchema,
  updateProductSchema,
  listProductsQuerySchema
} from "../validators/product.validator.js";

import {
  createProduct as createProductService,
  listProducts as listProductsService,
  getProduct as getProductService,
  updateProduct as updateProductService,
  deleteProduct as deleteProductService
} from "../services/product.service.js";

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

export const getProducts = async (req, res, next) => {
  try {
    const validation = listProductsQuerySchema.safeParse(req.query);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid product filters.",
        errors: validation.error.issues.map(issue => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    const result = await listProductsService(validation.data);

    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    next(error);
  }
};

export const getProductById = async (req, res, next) => {
  try {
    const product = await getProductService(req.params.identifier);

    return res.status(200).json({
      success: true,
      product
    });
  } catch (error) {
    next(error);
  }
};

export const createProduct = async (req, res, next) => {
  try {
    const validation = validate(createProductSchema, req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid product details.",
        errors: validation.errors
      });
    }

    const product = await createProductService(
      validation.data,
      req.user.id
    );

    return res.status(201).json({
      success: true,
      message: "Product created successfully.",
      product
    });
  } catch (error) {
    next(error);
  }
};

export const updateProduct = async (req, res, next) => {
  try {
    const validation = validate(updateProductSchema, req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid product update details.",
        errors: validation.errors
      });
    }

    const product = await updateProductService(
      req.params.id,
      validation.data
    );

    return res.status(200).json({
      success: true,
      message: "Product updated successfully.",
      product
    });
  } catch (error) {
    next(error);
  }
};

export const deleteProduct = async (req, res, next) => {
  try {
    const product = await deleteProductService(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Product archived successfully.",
      product
    });
  } catch (error) {
    next(error);
  }
};
