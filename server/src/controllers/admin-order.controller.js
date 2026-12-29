import {
  listAllOrders,
  getAdminOrder,
  updateAdminOrderStatus
} from "../services/admin-order.service.js";

import {
  listAdminOrdersSchema,
  updateAdminOrderStatusSchema
} from "../validators/admin-order.validator.js";

export const listAllOrdersController = async (req, res, next) => {
  try {
    const validation = listAdminOrdersSchema.safeParse(req.query);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid order filters.",
        errors: validation.error.issues
      });
    }

    const result = await listAllOrders(validation.data);

    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminOrderController = async (req, res, next) => {
  try {
    const order = await getAdminOrder(req.params.id);

    return res.status(200).json({
      success: true,
      order
    });
  } catch (error) {
    next(error);
  }
};

export const updateAdminOrderStatusController = async (req, res, next) => {
  try {
    const validation = updateAdminOrderStatusSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status.",
        errors: validation.error.issues
      });
    }

    const order = await updateAdminOrderStatus(
      req.params.id,
      validation.data.status
    );

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully.",
      order
    });
  } catch (error) {
    next(error);
  }
};
