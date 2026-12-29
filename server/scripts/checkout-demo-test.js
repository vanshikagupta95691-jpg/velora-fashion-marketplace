import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/prisma.js";
import { addCartItem } from "../src/services/cart-wishlist.service.js";
import { createOrder } from "../src/services/order.service.js";
import {
  createDemoPayment,
  completeDemoPayment
} from "../src/services/payment.service.js";

try {
  const email = `velora.test.${Date.now()}@example.com`;
  const passwordHash = await bcrypt.hash(
    crypto.randomBytes(32).toString("hex"),
    12
  );

  const customer = await prisma.user.create({
    data: {
      email,
      passwordHash,
      firstName: "Velora",
      lastName: "Test Customer",
      role: "CUSTOMER",
      isActive: true
    }
  });

  const address = await prisma.address.create({
    data: {
      userId: customer.id,
      label: "TEST ONLY",
      fullName: "Velora Test Customer",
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

  if (!variant) {
    throw new Error("No available non-rental product found for checkout test.");
  }

  await addCartItem(customer.id, {
    variantId: variant.id,
    quantity: 1
  });

  const order = await createOrder(customer.id, address.id);
  const payment = await createDemoPayment(customer.id, order.id);
  const completed = await completeDemoPayment(customer.id, order.id);

  const finalOrder = await prisma.order.findUnique({
    where: { id: order.id },
    include: { payments: true, items: true }
  });

  const remainingStock = await prisma.productVariant.findUnique({
    where: { id: variant.id },
    select: { stockQuantity: true }
  });

  const cart = await prisma.cart.findUnique({
    where: { userId: customer.id },
    include: { items: true }
  });

  console.log("\nVÉLORA CHECKOUT TEST RESULTS");
  console.log({
    customerCreated: customer.role === "CUSTOMER",
    deliveryAddressCreated: Boolean(address.id),
    product: variant.product.name,
    orderNumber: finalOrder.orderNumber,
    orderTotal: `₹${finalOrder.totalAmount}`,
    orderStatus: finalOrder.status,
    paymentMode: payment.mode,
    paymentStatus: finalOrder.payments[0]?.status,
    paymentSignatureVerified: finalOrder.payments[0]?.signatureVerified,
    completionStatus: completed.status,
    remainingStock: remainingStock.stockQuantity,
    cartEmpty: cart.items.length === 0
  });

  if (
    finalOrder.status !== "CONFIRMED" ||
    finalOrder.payments[0]?.status !== "CAPTURED" ||
    completed.status !== "CONFIRMED" ||
    cart.items.length !== 0
  ) {
    throw new Error("Checkout verification failed.");
  }

  console.log("\nSUCCESS: Demo checkout completed.");
  console.log("Test customer email:", email);
} catch (error) {
  console.error("CHECKOUT TEST FAILED:", error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
