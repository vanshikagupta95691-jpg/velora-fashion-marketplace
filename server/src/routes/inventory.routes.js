import { Router } from "express";
import {
  requireAuth,
  requireCsrf,
  requireAdmin
} from "../middleware/auth.middleware.js";
import { updateStock } from "../controllers/inventory.controller.js";

const router = Router();

router.patch(
  "/:productId/variants/:variantId/stock",
  requireAuth,
  requireCsrf,
  requireAdmin,
  updateStock
);

export default router;
