import { prisma } from "../config/prisma.js";
import AppError from "../utils/AppError.js";

const orderInclude = {
  items: true,
  payments: {
    select: {
      id: true,
      provider: true,
      status: true,
      amount: true,
      currency: true,
      paidAt: true,
      createdAt: true
    }
  }
};

const allowedTransitions = {
  CONFIRMED: "PROCESSING",
  PROCESSING: "SHIPPED",
  SHIPPED: "DELIVERED"
};

export const listAllOrders = async ({ page, limit, status, search }) => {
  const where = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { orderNumber: { contains: search, mode: "insensitive" } },
            { fullName: { contains: search, mode: "insensitive" } }
          ]
        }
      : {})
  };

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: orderInclude
    }),
    prisma.order.count({ where })
  ]);

  return {
    orders,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  };
};

export const getAdminOrder = async orderId => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: orderInclude
  });

  if (!order) throw new AppError("Order not found.", 404);

  return order;
};

export const updateAdminOrderStatus = async (orderId, nextStatus) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId }
  });

  if (!order) throw new AppError("Order not found.", 404);

  if (allowedTransitions[order.status] !== nextStatus) {
    throw new AppError(
      `Order cannot move from ${order.status} to ${nextStatus}.`,
      409
    );
  }

  const updated = await prisma.order.updateMany({
    where: { id: orderId, status: order.status },
    data: { status: nextStatus }
  });

  if (updated.count !== 1) {
    throw new AppError("Order status changed. Please refresh.", 409);
  }

  return getAdminOrder(orderId);
};
