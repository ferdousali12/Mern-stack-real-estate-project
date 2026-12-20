import express from "express";
import { createReport } from "../controllers/report.controller.js";
import { optionalUser } from "../middleware/auth.middleware.js";
import { createRateLimit } from "../middleware/rateLimit.middleware.js";

const router = express.Router();

const reportRateLimit = createRateLimit({
  scope: "report",
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: "You have sent too many reports. Please try again later.",
});

router.post("/", optionalUser, reportRateLimit, createReport);

export default router;
