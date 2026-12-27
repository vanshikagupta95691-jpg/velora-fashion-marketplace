import { Router } from "express";
import {
  requireAuth,
  requireCsrf,
  requireAdmin
} from "../middleware/auth.middleware.js";
import {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct
} from "../controllers/product.controller.js";

const router = Router();

router.get("/", getProducts);
router.get("/:identifier", getProductById);

router.post("/", requireAuth, requireCsrf, requireAdmin, createProduct);
router.patch("/:id", requireAuth, requireCsrf, requireAdmin, updateProduct);
router.delete("/:id", requireAuth, requireCsrf, requireAdmin, deleteProduct);

export default router;
