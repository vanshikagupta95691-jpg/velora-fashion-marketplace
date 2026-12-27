import { Router } from "express";
import {
  requireAuth,
  requireCsrf,
  requireAdmin
} from "../middleware/auth.middleware.js";

import {
  createImage,
  deleteImage,
  createVariant,
  updateVariant,
  deleteVariant
} from "../controllers/product-assets.controller.js";

const router = Router();

router.use(requireAuth, requireCsrf, requireAdmin);

router.post("/:productId/images", createImage);
router.delete("/:productId/images/:imageId", deleteImage);

router.post("/:productId/variants", createVariant);
router.patch("/:productId/variants/:variantId", updateVariant);
router.delete("/:productId/variants/:variantId", deleteVariant);

export default router;
