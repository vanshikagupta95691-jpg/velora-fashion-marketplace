import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/prisma.js";
import { addCartItem } from "../src/services/cart-wishlist.service.js";
import { createOrder, cancelOrder } from "../src/services/order.service.js";
import { createDemoPayment } from "../src/services/payment.service.js";

let customer;
let order;

try {
  const email = `velora.cancel.${Date.now()}@example.com`;

  customer = await prisma.user.create({
    data: {
      email,
      passwordHash: await bcrypt.hash(
        crypto.randomBytes(32).toString("hex"),
        12
      ),
      firstName: "Velora",
      lastName: "Cancel Test",
      role: "CUSTOMER",
      isActive: true
    }
  });

  const address = await prisma.address.create({
    data: {
      userId: customer.id,
      label: "TEST ONLY",
      fullName: "Velora Cancel Test",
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
    throw new Error("No available non-rental product found.");
  }

  const originalStock = variant.stockQuantity;

  await addCartItem(customer.id, {
    variantId: variant.id,
    quantity: 1
  });

  order = await createOrder(customer.id, address.id);
  const payment = await createDemoPayment(customer.id, order.id);

  const cancelledOrder = await cancelOrder(customer.id, order.id);

  const failedPayment = await prisma.payment.findUnique({
    where: { id: payment.paymentId }
  });

  const updatedVariant = await prisma.productVariant.findUnique({
    where: { id: variant.id }
  });

  console.log("\nVÉLORA ORDER CANCELLATION RESULTS");
  console.log({
    orderStatus: cancelledOrder.status,
    paymentStatus: failedPayment.status,
    failureReason: failedPayment.failureReason,
    originalStock,
    restoredStock: updatedVariant.stockQuantity,
    stockRestored: updatedVariant.stockQuantity === originalStock
  });

  if (
    cancelledOrder.status !== "CANCELLED" ||
    failedPayment.status !== "FAILED" ||
    updatedVariant.stockQuantity !== originalStock
  ) {
    throw new Error("Order cancellation verification failed.");
  }

  console.log("\nSUCCESS: Order cancellation works.");
} catch (error) {
  console.error("\nCANCELLATION TEST FAILED:", error.message);
  if (customer) console.error("Test customer ID:", customer.id);
  if (order) console.error("Test order ID:", order.id);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
