import { Router } from "express";
import {
  requireAuth,
  requireCsrf
} from "../middleware/auth.middleware.js";
import {
  createPayment,
  verifyPayment,
  createDemoPayment,
  completeDemoPayment,
  failDemoPayment
} from "../controllers/payment.controller.js";

const router = Router();

router.use(requireAuth);

router.post("/:orderId/create", requireCsrf, createPayment);
router.post("/verify", requireCsrf, verifyPayment);
router.post("/demo/:orderId/create", requireCsrf, createDemoPayment);
router.post("/demo/:orderId/complete", requireCsrf, completeDemoPayment);
router.post("/demo/:orderId/fail", requireCsrf, failDemoPayment);

export default router;
