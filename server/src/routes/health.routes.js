
import { Router } from "express";

const router = Router();

router.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "VÉLORA backend is running.",
    service: "velora-server",
    timestamp: new Date().toISOString()
  });
});

export default router;
