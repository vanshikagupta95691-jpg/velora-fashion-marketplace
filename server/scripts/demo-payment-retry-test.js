import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/prisma.js";
import { addCartItem } from "../src/services/cart-wishlist.service.js";
import { createOrder } from "../src/services/order.service.js";
import {
  createDemoPayment,
  failDemoPayment,
  completeDemoPayment
} from "../src/services/payment.service.js";

let customer;
let order;

try {
  const email = `velora.retry.test.${Date.now()}@example.com`;
  const passwordHash = await bcrypt.hash(
    crypto.randomBytes(32).toString("hex"),
    12
  );

  customer = await prisma.user.create({
    data: {
      email,
      passwordHash,
      firstName: "Velora",
      lastName: "Retry Tester",
      role: "CUSTOMER",
      isActive: true
    }
  });

  const address = await prisma.address.create({
    data: {
      userId: customer.id,
      label: "TEST ONLY",
      fullName: "Velora Retry Tester",
      phone: "9000000000",
      addressLine1: "1 Demo Street",
      city: "Jhansi",
      state: "Uttar Pradesh",
      postalCode: "284001",
      country: "India",
      isDefault: true
    }
  });

  const variant = await prisma.productVariant.findFirst({
    where: {
      isAvailable: true,
      stockQuantity: { gt: 0 },
      product: {
        status: "ACTIVE",
        type: { in: ["NEW", "THRIFT", "RESALE"] }
      }
    },
    include: { product: true },
    orderBy: { createdAt: "asc" }
  });

  if (
    !variant ||
    variant.product.status !== "ACTIVE" ||
    !variant.isAvailable ||
    variant.stockQuantity < 1
  ) {
    throw new Error("No available non-rental product found for the retry test.");
  }

  await addCartItem(customer.id, {
    variantId: variant.id,
    quantity: 1
  });

  order = await createOrder(customer.id, address.id);

  const firstPayment = await createDemoPayment(customer.id, order.id);
  const failure = await failDemoPayment(customer.id, order.id);

  const failedRecord = await prisma.payment.findUnique({
    where: { id: failure.paymentId }
  });

  const retryPayment = await createDemoPayment(customer.id, order.id);

  const pendingRetry = await prisma.payment.findFirst({
    where: {
      orderId: order.id,
      provider: "DEMO",
      status: "CREATED"
    },
    orderBy: { createdAt: "desc" }
  });

  if (!pendingRetry) {
    throw new Error("Retry payment record was not created.");
  }

  const completed = await completeDemoPayment(customer.id, order.id);

  const finalOrder = await prisma.order.findUnique({
    where: { id: order.id },
    include: { payments: true }
  });

  const captured = finalOrder.payments.find(
    payment => payment.id === pendingRetry.id
  );

  console.log("\nVÉLORA DEMO PAYMENT RETRY RESULTS");
  console.log({
    customerCreated: Boolean(customer.id),
    orderNumber: finalOrder.orderNumber,
    firstPaymentCreated: Boolean(firstPayment),
    firstPaymentStatus: failedRecord?.status,
    failureReason: failedRecord?.failureReason,
    retryCreated: Boolean(retryPayment),
    retryPaymentStatus: captured?.status,
    completionStatus: completed.status,
    finalOrderStatus: finalOrder.status,
    paymentAttempts: finalOrder.payments.length
  });

  if (
    failedRecord?.status !== "FAILED" ||
    !failedRecord.failureReason ||
    captured?.status !== "CAPTURED" ||
    finalOrder.status !== "CONFIRMED" ||
    completed.status !== "CONFIRMED"
  ) {
    throw new Error("Demo payment retry verification failed.");
  }

  console.log("\nSUCCESS: Failure and retry flow works.");
} catch (error) {
  console.error("\nDEMO RETRY TEST FAILED:", error.message);
  if (customer) console.error("Test customer ID:", customer.id);
  if (order) console.error("Test order ID:", order.id);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
