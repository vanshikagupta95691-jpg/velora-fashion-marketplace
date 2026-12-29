import { Router } from "express";
import {
  requireAuth,
  requireCsrf
} from "../middleware/auth.middleware.js";

import {
  createSellerListing,
  getSellerListings,
  editSellerListing,
  archiveSellerListing
} from "../controllers/seller.controller.js";

const router = Router();

router.use(requireAuth);

router.get("/products", getSellerListings);
router.post("/products", requireCsrf, createSellerListing);
router.patch("/products/:id", requireCsrf, editSellerListing);
router.delete("/products/:id", requireCsrf, archiveSellerListing);

export default router;
