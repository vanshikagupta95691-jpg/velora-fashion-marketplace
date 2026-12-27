import { updateStockSchema } from "../validators/inventory.validator.js";
import { updateVariantStock } from "../services/inventory.service.js";

export const updateStock = async (req, res, next) => {
  try {
    const validation = updateStockSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid stock details.",
        errors: validation.error.issues.map(issue => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    const variant = await updateVariantStock(
      req.params.productId,
      req.params.variantId,
      validation.data
    );

    return res.status(200).json({
      success: true,
      message: "Product stock updated successfully.",
      variant
    });
  } catch (error) {
    next(error);
  }
};
