import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/prisma.js";
import { addCartItem, getCart } from "../src/services/cart-wishlist.service.js";
import { createOrder } from "../src/services/order.service.js";
import {
  createDemoPayment,
  completeDemoPayment
} from "../src/services/payment.service.js";

let customer;
let order;

try {
  const email = `velora.rental.test.${Date.now()}@example.com`;
  const passwordHash = await bcrypt.hash(
    crypto.randomBytes(32).toString("hex"),
    12
  );

  customer = await prisma.user.create({
    data: {
      email,
      passwordHash,
      firstName: "Velora",
      lastName: "Rental Tester",
      role: "CUSTOMER",
      isActive: true
    }
  });

  const address = await prisma.address.create({
    data: {
      userId: customer.id,
      label: "TEST ONLY",
      fullName: "Velora Rental Tester",
      phone: "9000000000",
      addressLine1: "1 Demo Street",
      city: "Jhansi",
      state: "Uttar Pradesh",
      postalCode: "284001",
      country: "India",
      isDefault: true
    }
  });

  const variant = await prisma.productVariant.findUnique({
    where: { sku: "VEL-DRESS-001" },
    include: { product: true }
  });

  if (
    !variant ||
    variant.product.type !== "RENTAL" ||
    variant.product.status !== "ACTIVE" ||
    !variant.isAvailable ||
    variant.stockQuantity < 1
  ) {
    throw new Error("The sample rental dress is unavailable.");
  }

  const rentalStartDate = new Date(
    Date.now() + crypto.randomInt(30, 3650) * 24 * 60 * 60 * 1000
  );
  rentalStartDate.setUTCHours(0, 0, 0, 0);

  const rentalEndDate = new Date(rentalStartDate);
  rentalEndDate.setUTCDate(rentalEndDate.getUTCDate() + 1);
  rentalEndDate.setUTCHours(23, 59, 0, 0);

  const cart = await addCartItem(customer.id, {
    variantId: variant.id,
    quantity: 1,
    rentalStartDate: rentalStartDate.toISOString(),
    rentalEndDate: rentalEndDate.toISOString()
  });

  const cartItem = cart.items.find(item => item.variantId === variant.id);

  if (
    cartItem?.pricing.rentalDays !== 2 ||
    cart.summary.rentalCharges !== 1798 ||
    cart.summary.securityDeposits !== 1500 ||
    cart.summary.totalPayable !== 3298
  ) {
    throw new Error(
      `Unexpected cart pricing: ${JSON.stringify(cart.summary)}`
    );
  }

  order = await createOrder(customer.id, address.id);

  const payment = await createDemoPayment(customer.id, order.id);
  const completed = await completeDemoPayment(customer.id, order.id);

  const finalOrder = await prisma.order.findUnique({
    where: { id: order.id },
    include: { payments: true, items: true }
  });

  const remainingVariant = await prisma.productVariant.findUnique({
    where: { id: variant.id },
    select: { stockQuantity: true, isAvailable: true }
  });

  const finalCart = await getCart(customer.id);
  const orderItem = finalOrder.items[0];
  const capturedPayment = finalOrder.payments.find(
    item => item.provider === "DEMO"
  );

  const results = {
    customerCreated: Boolean(customer.id),
    product: variant.product.name,
    rentalDays: orderItem.rentalDays,
    dailyRentalPrice: `₹${orderItem.unitPrice}`,
    rentalCharge: `₹${orderItem.lineTotal}`,
    securityDeposit: `₹${orderItem.securityDeposit}`,
    orderTotal: `₹${finalOrder.totalAmount}`,
    orderStatus: finalOrder.status,
    paymentMode: payment.mode,
    paymentStatus: capturedPayment?.status,
    completionStatus: completed.status,
    remainingStock: remainingVariant.stockQuantity,
    cartEmpty: finalCart.items.length === 0
  };

  console.log("\nVÉLORA RENTAL CHECKOUT TEST RESULTS");
  console.log(results);

  if (
    orderItem.rentalDays !== 2 ||
    Number(orderItem.lineTotal) !== 1798 ||
    Number(orderItem.securityDeposit) !== 1500 ||
    Number(finalOrder.totalAmount) !== 3298 ||
    finalOrder.status !== "CONFIRMED" ||
    capturedPayment?.status !== "CAPTURED" ||
    completed.status !== "CONFIRMED" ||
    remainingVariant.stockQuantity !== variant.stockQuantity ||
    finalCart.items.length !== 0
  ) {
    throw new Error("Rental checkout verification failed.");
  }

  console.log("\nSUCCESS: Rental demo checkout completed.");
  console.log("Test customer email:", email);
} catch (error) {
  console.error("RENTAL CHECKOUT TEST FAILED:", error.message);
  if (customer) console.error("Test customer ID:", customer.id);
  if (order) console.error("Created order ID:", order.id);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
