import express from "express";
import {
  acceptQuote,
  createReview,
  createServiceRequest,
  getMyServiceRequests,
  getServiceRequest,
  updateServiceRequestStatus,
} from "../controllers/serviceRequest.controller.js";
import { getServiceNotifications, readServiceNotifications } from "../controllers/serviceNotification.controller.js";
import { verifyUser } from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/", verifyUser, createServiceRequest);
router.get("/mine", verifyUser, getMyServiceRequests);
router.get("/notifications", verifyUser, getServiceNotifications);
router.patch("/notifications/read", verifyUser, readServiceNotifications);
router.get("/:id", verifyUser, getServiceRequest);
router.patch("/:id/status", verifyUser, updateServiceRequestStatus);
router.post("/:id/quotes/:quoteId/accept", verifyUser, acceptQuote);
router.post("/:id/review", verifyUser, createReview);

export default router;
