import express from "express";
import {
  forgotPassword,
  resetPassword,
  signup,
  signin,
  signout,
  getMe,
} from "../controllers/auth.controller.js";
import { verifyUser } from "../middleware/auth.middleware.js";
import { createRateLimit } from "../middleware/rateLimit.middleware.js";

const router = express.Router();
const resetWindowMs = 15 * 60 * 1000;
const requestResetLimit = createRateLimit({ scope: "request-password-reset", windowMs: resetWindowMs });
const redeemResetLimit = createRateLimit({ scope: "redeem-password-reset", windowMs: resetWindowMs, max: 15 });

router.post("/signup", signup);
router.post("/signin", signin);
router.post("/signout", signout);
router.post("/forgot-password", requestResetLimit, forgotPassword);
router.post("/reset-password", redeemResetLimit, resetPassword);
router.get("/me", verifyUser, getMe);

export default router;
