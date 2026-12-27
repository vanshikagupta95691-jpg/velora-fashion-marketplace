import { Router } from "express";
import {
  requireAuth,
  requireCsrf,
  requireAdmin
} from "../middleware/auth.middleware.js";
import {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory
} from "../controllers/category.controller.js";

const router = Router();

router.get("/", getCategories);
router.get("/:identifier", getCategoryById);

router.post("/", requireAuth, requireCsrf, requireAdmin, createCategory);
router.patch("/:id", requireAuth, requireCsrf, requireAdmin, updateCategory);
router.delete("/:id", requireAuth, requireCsrf, requireAdmin, deleteCategory);

export default router;
