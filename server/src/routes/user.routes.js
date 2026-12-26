import { Router } from "express";
import { requireAuth, requireCsrf } from "../middleware/auth.middleware.js";
import { updateProfile } from "../controllers/user.controller.js";
import { changePassword } from "../controllers/password.controller.js";
import { deactivateAccount } from "../controllers/account.controller.js";
import {
  getAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress
} from "../controllers/address.controller.js";

const router = Router();

router.get("/me", requireAuth, (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user
  });
});

router.patch("/me", requireAuth, requireCsrf, updateProfile);
router.patch("/change-password", requireAuth, requireCsrf, changePassword);
router.patch("/deactivate", requireAuth, requireCsrf, deactivateAccount);

router.get("/addresses", requireAuth, getAddresses);
router.post("/addresses", requireAuth, requireCsrf, createAddress);
router.patch("/addresses/:id/default", requireAuth, requireCsrf, setDefaultAddress);
router.patch("/addresses/:id", requireAuth, requireCsrf, updateAddress);
router.delete("/addresses/:id", requireAuth, requireCsrf, deleteAddress);

export default router;
