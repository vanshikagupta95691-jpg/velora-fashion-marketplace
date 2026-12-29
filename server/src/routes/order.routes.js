import { Router } from "express";
import {
  requireAuth,
  requireCsrf
} from "../middleware/auth.middleware.js";
import {
  createOrder,
  listOrders,
  getOrder,
  cancelOrder
} from "../controllers/order.controller.js";

const router = Router();

router.use(requireAuth);

router.post("/", requireCsrf, createOrder);
router.get("/", listOrders);
router.get("/:id", getOrder);
router.patch("/:id/cancel", requireCsrf, cancelOrder);

export default router;
