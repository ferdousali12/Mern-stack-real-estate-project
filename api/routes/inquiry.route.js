import express from "express";
import {
  assignInquiry,
  createInquiry,
  getInquiries,
  getInquiry,
  getUnreadCount,
  updateInquiryStatus,
} from "../controllers/inquiry.controller.js";
import { optionalUser, verifyUser } from "../middleware/auth.middleware.js";
import { createRateLimit } from "../middleware/rateLimit.middleware.js";

const router = express.Router();

const inquiryRateLimit = createRateLimit({
  scope: "inquiry",
  windowMs: Number(process.env.INQUIRY_RATE_LIMIT_WINDOW_MS) || 60 * 60 * 1000,
  max: Number(process.env.INQUIRY_RATE_LIMIT_MAX) || 5,
  message: "You have sent too many inquiries. Please try again later.",
});

router.post("/", optionalUser, inquiryRateLimit, createInquiry);
router.get("/", verifyUser, getInquiries);
router.get("/unread-count", verifyUser, getUnreadCount);
router.get("/:id", verifyUser, getInquiry);
router.patch("/:id/status", verifyUser, updateInquiryStatus);
router.patch("/:id/assign", verifyUser, assignInquiry);

export default router;
