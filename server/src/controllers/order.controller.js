import { createOrderSchema } from "../validators/order.validator.js";
import {
  createOrder as createOrderService,
  listOrders as listOrdersService,
  getOrder as getOrderService,
  cancelOrder as cancelOrderService
} from "../services/order.service.js";

export const createOrder = async (req, res, next) => {
  try {
    const validation = createOrderSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid checkout details.",
        errors: validation.error.issues.map(issue => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    const order = await createOrderService(
      req.user.id,
      validation.data.addressId
    );

    return res.status(201).json({
      success: true,
      message: "Order created successfully. Payment is pending.",
      order
    });
  } catch (error) {
    next(error);
  }
};

export const listOrders = async (req, res, next) => {
  try {
    const orders = await listOrdersService(req.user.id);
    return res.status(200).json({ success: true, orders });
  } catch (error) {
    next(error);
  }
};

export const getOrder = async (req, res, next) => {
  try {
    const order = await getOrderService(req.user.id, req.params.id);
    return res.status(200).json({ success: true, order });
  } catch (error) {
    next(error);
  }
};

export const cancelOrder = async (req, res, next) => {
  try {
    const order = await cancelOrderService(req.user.id, req.params.id);

    return res.status(200).json({
      success: true,
      message: "Order cancelled successfully.",
      order
    });
  } catch (error) {
    next(error);
  }
};
