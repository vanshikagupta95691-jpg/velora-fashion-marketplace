import { Router } from "express";
import { requireAuth, requireCsrf } from "../middleware/auth.middleware.js";
import {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart
} from "../controllers/cart-wishlist.controller.js";

const router = Router();

router.use(requireAuth);

router.get("/", getCart);
router.post("/items", requireCsrf, addCartItem);
router.patch("/items/:itemId", requireCsrf, updateCartItem);
router.delete("/items/:itemId", requireCsrf, removeCartItem);
router.delete("/", requireCsrf, clearCart);

export default router;
