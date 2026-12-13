import express from "express";
import {
  createQuote,
  getMyProviderProfile,
  getPublicProvider,
  listProviderAssignments,
  listProviderJobs,
  listProviderQuotes,
  listProviderReviews,
  listPublicProviders,
  upsertProviderProfile,
  withdrawQuote,
} from "../controllers/provider.controller.js";
import { requireRole, verifyUser } from "../middleware/auth.middleware.js";

const router = express.Router();

router.get("/", listPublicProviders);
router.get("/me", verifyUser, getMyProviderProfile);
router.put("/profile", verifyUser, upsertProviderProfile);
router.get("/jobs", verifyUser, requireRole("provider"), listProviderJobs);
router.get("/assignments", verifyUser, listProviderAssignments);
router.get("/quotes", verifyUser, listProviderQuotes);
router.get("/reviews", verifyUser, listProviderReviews);
router.post("/jobs/:id/quote", verifyUser, requireRole("provider"), createQuote);
router.delete("/quotes/:id", verifyUser, withdrawQuote);
router.get("/:id", getPublicProvider);

export default router;
