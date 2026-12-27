import { z } from "zod";
import {
  createCategorySchema,
  updateCategorySchema
} from "../validators/category.validator.js";
import {
  listCategories,
  getCategory,
  createCategory as createCategoryService,
  updateCategory as updateCategoryService,
  deleteCategory as deleteCategoryService
} from "../services/category.service.js";

const validate = (schema, data) => {
  const result = schema.safeParse(data);

  if (!result.success) {
    const error = new Error("Invalid category data.");
    error.statusCode = 400;
    error.details = z.treeifyError(result.error);
    throw error;
  }

  return result.data;
};

export const getCategories = async (req, res, next) => {
  try {
    const categories = await listCategories();

    return res.status(200).json({
      success: true,
      count: categories.length,
      categories
    });
  } catch (error) {
    next(error);
  }
};

export const getCategoryById = async (req, res, next) => {
  try {
    const category = await getCategory(req.params.identifier);

    return res.status(200).json({
      success: true,
      category
    });
  } catch (error) {
    next(error);
  }
};

export const createCategory = async (req, res, next) => {
  try {
    const data = validate(createCategorySchema, req.body);
    const category = await createCategoryService(data);

    return res.status(201).json({
      success: true,
      message: "Category created successfully.",
      category
    });
  } catch (error) {
    next(error);
  }
};

export const updateCategory = async (req, res, next) => {
  try {
    const data = validate(updateCategorySchema, req.body);
    const category = await updateCategoryService(req.params.id, data);

    return res.status(200).json({
      success: true,
      message: "Category updated successfully.",
      category
    });
  } catch (error) {
    next(error);
  }
};

export const deleteCategory = async (req, res, next) => {
  try {
    await deleteCategoryService(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Category deleted successfully."
    });
  } catch (error) {
    next(error);
  }
};
