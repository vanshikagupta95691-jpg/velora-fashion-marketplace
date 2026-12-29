import { Router } from "express";
import {
  requireAuth,
  requireAdmin,
  requireCsrf
} from "../middleware/auth.middleware.js";
import {
  listAllOrdersController,
  getAdminOrderController,
  updateAdminOrderStatusController
} from "../controllers/admin-order.controller.js";

import {
  getPendingProducts,
  approveProductListing,
  rejectProductListing
} from "../controllers/admin-product.controller.js";

const router = Router();

router.use(requireAuth, requireAdmin);

router.get("/me", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Administrator access granted.",
    admin: req.user
  });
});

router.get("/products/pending", getPendingProducts);
router.patch("/products/:id/approve", requireCsrf, approveProductListing);
router.patch("/products/:id/reject", requireCsrf, rejectProductListing);

router.get("/orders", listAllOrdersController);
router.get("/orders/:id", getAdminOrderController);
router.patch("/orders/:id/status", requireCsrf, updateAdminOrderStatusController);

export default router;
