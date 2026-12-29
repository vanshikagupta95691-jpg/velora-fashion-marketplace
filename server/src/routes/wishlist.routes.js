import { Router } from "express";
import { requireAuth, requireCsrf } from "../middleware/auth.middleware.js";
import {
  getWishlist,
  addWishlistItem,
  removeWishlistItem
} from "../controllers/cart-wishlist.controller.js";

const router = Router();

router.use(requireAuth);

router.get("/", getWishlist);
router.post("/:productId", requireCsrf, addWishlistItem);
router.delete("/:productId", requireCsrf, removeWishlistItem);

export default router;
