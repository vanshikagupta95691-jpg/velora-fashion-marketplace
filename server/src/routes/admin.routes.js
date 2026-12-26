import { Router } from "express";
import {
  requireAuth,
  requireAdmin
} from "../middleware/auth.middleware.js";

const router = Router();

router.get("/me", requireAuth, requireAdmin, (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Administrator access granted.",
    admin: req.user
  });
});

export default router;
