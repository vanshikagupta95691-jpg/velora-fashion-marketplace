import { Router } from "express";
import { requireAuth, requireCsrf } from "../middleware/auth.middleware.js";
import { rateLimit } from "express-rate-limit";
import {
  register,
  login,
  logout
} from "../controllers/auth.controller.js";

const router = Router();

const registrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many registration attempts. Please try again later."
  }
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again later."
  }
});

router.post("/register", registrationLimiter, register);
router.post("/login", loginLimiter, login);
router.post("/logout", requireAuth, requireCsrf, logout);

export default router;
