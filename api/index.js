import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import cookieParser from "cookie-parser";
import path from "node:path";
import authrouter from "./routes/auth.route.js";
import userrouter from "./routes/user.route.js";
import listingrouter from "./routes/listing.route.js";
import adminrouter from "./routes/admin.route.js";
import locationrouter from "./routes/location.route.js";
import exchangeRateRouter from "./routes/exchangeRate.route.js";
import inquiryRouter from "./routes/inquiry.route.js";
import companyRouter from "./routes/company.route.js";
import providerRouter from "./routes/provider.route.js";
import serviceRequestRouter from "./routes/serviceRequest.route.js";
import tenancyRouter from "./routes/tenancy.route.js";
import reportRouter from "./routes/report.route.js";
import dashboardRouter from "./routes/dashboard.route.js";
import User from "./model/user.model.js";
import { normalizeEmails } from "./migrations/normalizeEmails.js";
import { applyLocationDefaults } from "./migrations/locationDefaults.js";
import { applyListingPhase3Defaults } from "./migrations/listingPhase3Defaults.js";
import { applyListingStatusDefaults } from "./migrations/listingStatusDefaults.js";
import { applyRoleProfileDefaults } from "./migrations/roleProfileDefaults.js";
import { applyReportStatusDefaults } from "./migrations/reportStatusDefaults.js";
import { startExchangeRateScheduler } from "./services/exchangeRates.js";

const app = express();
const trustedProxies = process.env.TRUSTED_PROXIES?.trim();
if (trustedProxies) app.set("trust proxy", trustedProxies);

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Serve locally stored listing images (used when Cloudinary is not configured).
app.use("/uploads", express.static(path.resolve(process.cwd(), "api/uploads"), {
  setHeaders: (res) => res.setHeader("X-Content-Type-Options", "nosniff"),
}));

mongoose
  .connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/estate")
  .then(async () => {
    console.log("Connected to estate DB!");

    await Promise.all([
      User.updateMany(
        { role: { $exists: false } },
        { $set: { role: "buyer" } },
      ),
      User.updateMany(
        { status: { $exists: false } },
        { $set: { status: "active" } },
      ),
      User.updateMany(
        { preferredCurrency: { $exists: false } },
        { $set: { preferredCurrency: "USD" } },
      ),
    ]);

    try {
      await normalizeEmails();
      await applyLocationDefaults();
      await applyListingPhase3Defaults();
      await applyListingStatusDefaults();
      await applyRoleProfileDefaults();
      await applyReportStatusDefaults();
    } catch (err) {
      console.error("Startup migration error:", err);
    }

    startExchangeRateScheduler();
  })
  .catch((err) => console.error("Connection error:", err));

app.use("/api/auth", authrouter);
app.use("/api/user", userrouter);
app.use("/api/listing", listingrouter);
app.use("/api/locations", locationrouter);
app.use("/api/rates", exchangeRateRouter);
app.use("/api/admin", adminrouter);
app.use("/api/inquiry", inquiryRouter);
app.use("/api/company", companyRouter);
app.use("/api/provider", providerRouter);
app.use("/api/service-requests", serviceRequestRouter);
app.use("/api/tenancy", tenancyRouter);
app.use("/api/report", reportRouter);
app.use("/api/dashboard", dashboardRouter);

// Lightweight status check used by the client banner. The browser can only
// reach MongoDB through this API, so this is the source of truth for
// "is the backend and its database connection alive?".
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    db: mongoose.connection.readyState === 1,
    uptime: Math.round(process.uptime()),
  });
});

app.use((err, req, res, next) => {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Internal Server Error";

  if (err.type === "entity.too.large") {
    statusCode = 413;
    message =
      "That request is too large. Images are uploaded separately and each must be 5 MB or smaller.";
  }

  if (err.code === 11000) {
    statusCode = 409;
    message = "Username or email is already in use";
  }

  return res.status(statusCode).json({
    success: false,
    statusCode,
    message,
  });
});

app.listen(3000, () => {
  console.log("the server is on the 3000 port");
});
