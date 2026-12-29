import {
  listPendingProducts,
  approveProduct,
  rejectProduct
} from "../services/admin-product.service.js";

export const getPendingProducts = async (req, res, next) => {
  try {
    const products = await listPendingProducts();

    return res.status(200).json({
      success: true,
      count: products.length,
      products
    });
  } catch (error) {
    next(error);
  }
};

export const approveProductListing = async (req, res, next) => {
  try {
    const product = await approveProduct(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Product listing approved and published.",
      product
    });
  } catch (error) {
    next(error);
  }
};

export const rejectProductListing = async (req, res, next) => {
  try {
    const product = await rejectProduct(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Product listing rejected.",
      product
    });
  } catch (error) {
    next(error);
  }
};
