import {
  createPayment as createPaymentService,
  verifyPayment as verifyPaymentService,
  createDemoPayment as createDemoPaymentService,
  completeDemoPayment as completeDemoPaymentService,
  failDemoPayment as failDemoPaymentService
} from "../services/payment.service.js";

import {
  createPaymentSchema,
  verifyPaymentSchema
} from "../validators/payment.validator.js";

export const createPayment = async (req, res, next) => {
  try {
    const validation = createPaymentSchema.safeParse({
      orderId: req.params.orderId
    });

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID."
      });
    }

    const payment = await createPaymentService(
      req.user.id,
      validation.data.orderId
    );

    return res.status(201).json({
      success: true,
      message: "Razorpay payment order created.",
      payment
    });
  } catch (error) {
    next(error);
  }
};

export const verifyPayment = async (req, res, next) => {
  try {
    const validation = verifyPaymentSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment verification details.",
        errors: validation.error.issues.map(issue => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    const result = await verifyPaymentService(
      req.user.id,
      validation.data
    );

    return res.status(200).json({
      success: true,
      message: "Payment verified and order confirmed.",
      result
    });
  } catch (error) {
    next(error);
  }
};

export const createDemoPayment = async (req, res, next) => {
  try {
    const payment = await createDemoPaymentService(
      req.user.id,
      req.params.orderId
    );

    return res.status(201).json({
      success: true,
      message: "Demo payment created. No real money will be charged.",
      payment
    });
  } catch (error) {
    next(error);
  }
};

export const completeDemoPayment = async (req, res, next) => {
  try {
    const result = await completeDemoPaymentService(
      req.user.id,
      req.params.orderId
    );

    return res.status(200).json({
      success: true,
      message: "Demo payment completed successfully.",
      result
    });
  } catch (error) {
    next(error);
  }
};


export const failDemoPayment = async (req, res, next) => {
  try {
    const result = await failDemoPaymentService(
      req.user.id,
      req.params.orderId
    );

    return res.status(200).json({
      success: true,
      message: "Demo payment failed. You can retry payment.",
      result
    });
  } catch (error) {
    next(error);
  }
};
