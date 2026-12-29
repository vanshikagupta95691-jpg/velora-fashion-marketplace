import { z } from "zod";

export const createPaymentSchema = z.object({
  orderId: z.string().trim().min(1).max(100)
}).strict();

export const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().trim().min(1).max(100),
  razorpay_payment_id: z.string().trim().min(1).max(100),
  razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/i)
}).strict();
