import crypto from "node:crypto";
import Razorpay from "razorpay";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import AppError from "../utils/AppError.js";

const getGateway = () => {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new AppError("Razorpay payment credentials are not configured.", 503);
  }

  return new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET
  });
};

const toPaise = value => {
  const amount = String(value);
  const match = amount.match(/^(\d+)(?:\.(\d{1,2}))?$/);

  if (!match) {
    throw new AppError("Invalid order amount.", 400);
  }

  const paise = BigInt(match[1]) * 100n +
    BigInt((match[2] || "").padEnd(2, "0"));

  if (paise <= 0n || paise > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new AppError("Order amount is outside the supported payment range.", 400);
  }

  return Number(paise);
};

export const createPayment = async (userId, orderId) => {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    include: {
      payments: {
        where: { status: "CREATED" },
        orderBy: { createdAt: "desc" },
        take: 1
      }
    }
  });

  if (!order) throw new AppError("Order not found.", 404);

  if (order.status !== "PENDING_PAYMENT") {
    throw new AppError("This order is not awaiting payment.", 409);
  }

  const existingPayment = order.payments[0];

  if (existingPayment) {
    return {
      keyId: env.RAZORPAY_KEY_ID,
      razorpayOrderId: existingPayment.razorpayOrderId,
      amount: toPaise(order.totalAmount.toString()),
      currency: order.currency,
      paymentId: existingPayment.id
    };
  }

  const amount = toPaise(order.totalAmount.toString());
  const gateway = getGateway();

  const gatewayOrder = await gateway.orders.create({
    amount,
    currency: order.currency,
    receipt: order.orderNumber,
    notes: {
      internalOrderId: order.id,
      orderNumber: order.orderNumber
    }
  });

  const payment = await prisma.payment.create({
    data: {
      orderId: order.id,
      amount: order.totalAmount,
      currency: order.currency,
      razorpayOrderId: gatewayOrder.id
    }
  });

  return {
    keyId: env.RAZORPAY_KEY_ID,
    razorpayOrderId: gatewayOrder.id,
    amount: gatewayOrder.amount,
    currency: gatewayOrder.currency,
    paymentId: payment.id
  };
};

export const verifyPayment = async (userId, data) => {
  const gateway = getGateway();
  const {
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: razorpayPaymentId,
    razorpay_signature: signature
  } = data;

  const payment = await prisma.payment.findUnique({
    where: { razorpayOrderId },
    include: { order: true }
  });

  if (!payment || payment.order.userId !== userId) {
    throw new AppError("Payment not found.", 404);
  }

  if (
    payment.status === "CAPTURED" &&
    payment.razorpayPaymentId === razorpayPaymentId &&
    payment.signatureVerified
  ) {
    return { orderId: payment.orderId, status: "CONFIRMED" };
  }

  if (payment.order.status !== "PENDING_PAYMENT") {
    throw new AppError("This order is no longer awaiting payment.", 409);
  }

  const expectedSignature = crypto
    .createHmac("sha256", env.RAZORPAY_KEY_SECRET)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest();

  let receivedSignature;

  try {
    receivedSignature = Buffer.from(signature, "hex");
  } catch {
    throw new AppError("Invalid payment signature.", 400);
  }

  if (
    receivedSignature.length !== expectedSignature.length ||
    !crypto.timingSafeEqual(receivedSignature, expectedSignature)
  ) {
    throw new AppError("Payment signature verification failed.", 400);
  }

  const gatewayPayment = await gateway.payments.fetch(razorpayPaymentId);

  if (
    gatewayPayment.order_id !== razorpayOrderId ||
    gatewayPayment.amount !== toPaise(payment.amount.toString()) ||
    gatewayPayment.currency !== payment.currency
  ) {
    throw new AppError("Payment details do not match the order.", 400);
  }

  if (gatewayPayment.status !== "captured") {
    throw new AppError("Payment has not been captured yet.", 409);
  }

  await prisma.$transaction(async tx => {
    const currentPayment = await tx.payment.findUnique({
      where: { id: payment.id }
    });

    if (!currentPayment) {
      throw new AppError("Demo payment not found.", 404);
    }

    if (
      currentPayment.status === "CAPTURED" &&
      currentPayment.razorpayPaymentId === razorpayPaymentId
    ) {
      return;
    }

    if (currentPayment.status !== "CREATED") {
      throw new AppError("Payment status has changed. Please refresh.", 409);
    }

    const updatedOrder = await tx.order.updateMany({
      where: {
        id: payment.orderId,
        userId,
        status: "PENDING_PAYMENT"
      },
      data: { status: "CONFIRMED" }
    });

    if (updatedOrder.count !== 1) {
      throw new AppError("Order status changed. Please contact support.", 409);
    }

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "CAPTURED",
        razorpayPaymentId,
        signatureVerified: true,
        paidAt: new Date()
      }
    });
  }, {
    isolationLevel: "Serializable"
  });

  return {
    orderId: payment.orderId,
    status: "CONFIRMED"
  };
};

export const createDemoPayment = async (userId, orderId) => {
  if (env.NODE_ENV === "production") {
    throw new AppError("Demo payments are disabled in production.", 403);
  }
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    include: {
      payments: {
        where: { provider: "DEMO", status: "CREATED" },
        orderBy: { createdAt: "desc" },
        take: 1
      }
    }
  });

  if (!order) throw new AppError("Order not found.", 404);

  if (order.status !== "PENDING_PAYMENT") {
    throw new AppError("This order is not awaiting payment.", 409);
  }

  const existingPayment = order.payments[0];

  if (existingPayment) {
    return {
      paymentId: existingPayment.id,
      orderId: order.id,
      amount: order.totalAmount.toString(),
      currency: order.currency,
      mode: "DEMO"
    };
  }

  const payment = await prisma.payment.create({
    data: {
      orderId: order.id,
      provider: "DEMO",
      amount: order.totalAmount,
      currency: order.currency,
      razorpayOrderId: `DEMO_ORDER_${crypto.randomUUID()}`
    }
  });

  return {
    paymentId: payment.id,
    orderId: order.id,
    amount: order.totalAmount.toString(),
    currency: order.currency,
    mode: "DEMO"
  };
};

export const completeDemoPayment = async (userId, orderId) => {
  if (env.NODE_ENV === "production") {
    throw new AppError("Demo payments are disabled in production.", 403);
  }
  const payment = await prisma.payment.findFirst({
    where: {
      orderId,
      provider: "DEMO",
      order: { userId }
    },
    orderBy: { createdAt: "desc" }
  });

  if (!payment) throw new AppError("Demo payment not found.", 404);

  const result = await prisma.$transaction(async tx => {
    const currentPayment = await tx.payment.findUnique({
      where: { id: payment.id },
      include: { order: true }
    });

    if (!currentPayment) {
      throw new AppError("Demo payment not found.", 404);
    }

    if (
      currentPayment.status === "CAPTURED" &&
      currentPayment.order.status === "CONFIRMED"
    ) {
      return { orderId, status: "CONFIRMED", mode: "DEMO" };
    }

    if (
      currentPayment.status !== "CREATED" ||
      currentPayment.order.status !== "PENDING_PAYMENT"
    ) {
      throw new AppError("Demo payment cannot be completed.", 409);
    }

    const updatedOrder = await tx.order.updateMany({
      where: {
        id: orderId,
        userId,
        status: "PENDING_PAYMENT"
      },
      data: { status: "CONFIRMED" }
    });

    if (updatedOrder.count !== 1) {
      throw new AppError("Order status changed. Please refresh.", 409);
    }

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "CAPTURED",
        razorpayPaymentId: `DEMO_PAYMENT_${crypto.randomUUID()}`,
        signatureVerified: false,
        paidAt: new Date()
      }
    });

    return { orderId, status: "CONFIRMED", mode: "DEMO" };
  }, {
    isolationLevel: "Serializable"
  });

  return result;
};


export const failDemoPayment = async (userId, orderId) => {
  if (env.NODE_ENV === "production") {
    throw new AppError("Demo payments are disabled in production.", 403);
  }

  const payment = await prisma.payment.findFirst({
    where: {
      orderId,
      provider: "DEMO",
      status: "CREATED",
      order: { userId }
    },
    orderBy: { createdAt: "desc" }
  });

  if (!payment) {
    throw new AppError("Pending demo payment not found.", 404);
  }

  const updated = await prisma.payment.updateMany({
    where: {
      id: payment.id,
      status: "CREATED"
    },
    data: {
      status: "FAILED",
      failureReason: "Simulated demo payment failure."
    }
  });

  if (updated.count !== 1) {
    throw new AppError("Payment status changed. Please retry.", 409);
  }

  return {
    orderId,
    paymentId: payment.id,
    status: "FAILED",
    mode: "DEMO"
  };
};
