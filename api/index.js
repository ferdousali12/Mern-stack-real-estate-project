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
import { reserveListingPhotoAccess } from "./utils/listingPhotoMaintenance.js";
import { readRuntimeConfig } from "./config/runtime.js";
import { apiError } from "./middleware/apiError.js";
import { startExchangeRateScheduler } from "./services/exchangeRates.js";

const app = express();
app.disable("x-powered-by");
const trustedProxies = process.env.TRUSTED_PROXIES?.trim();
if (trustedProxies) app.set("trust proxy", trustedProxies);

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Serve locally stored listing images (used when Cloudinary is not configured).
app.use("/uploads", express.static(path.resolve(process.cwd(), "api/uploads"), {
  setHeaders: (res) => res.setHeader("X-Content-Type-Options", "nosniff"),
}));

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
  const db = mongoose.connection.readyState === 1;
  res.set("Cache-Control", "no-store").status(db ? 200 : 503).json({
    success: db,
    db,
    uptime: Math.round(process.uptime()),
  });
});

app.use(apiError);

async function start() {
  let config;
  try {
    config = readRuntimeConfig(process.env);
  } catch (err) {
    console.error("[startup]", err.message);
    process.exitCode = 1;
    return;
  }

  let stage = "database connection";
  let releasePhotoWriter;
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
    stage = "photo maintenance coordination";
    releasePhotoWriter = await reserveListingPhotoAccess(mongoose.connection.db, "writer");
    stage = "startup migrations";
    await Promise.all([
      User.updateMany({ role: { $exists: false } }, { $set: { role: "buyer" } }),
      User.updateMany({ status: { $exists: false } }, { $set: { status: "active" } }),
      User.updateMany({ preferredCurrency: { $exists: false } }, { $set: { preferredCurrency: "USD" } }),
    ]);
    await normalizeEmails();
    await applyLocationDefaults();
    await applyListingPhase3Defaults();
    await applyListingStatusDefaults();
    await applyRoleProfileDefaults();
    await applyReportStatusDefaults();
    stage = "account indexes";
    await User.init();
    stage = "HTTP listener";
    const server = app.listen(config.port, (error) => {
      if (error) return;
      console.log(`[startup] API ready on port ${config.port}`);
      startExchangeRateScheduler();
    });

    const shutdown = () => {
      const deadline = setTimeout(() => process.exit(1), 10_000);
      deadline.unref();
      server.close(async (error) => {
        try {
          await releasePhotoWriter();
          await mongoose.disconnect();
          if (error) process.exitCode = 1;
        } catch {
          console.error("[shutdown] Could not finish photo coordination or database disconnect");
          process.exitCode = 1;
          await mongoose.disconnect().catch(() => {});
        } finally {
          clearTimeout(deadline);
        }
      });
    };
    process.once("SIGTERM", shutdown);
    process.once("SIGINT", shutdown);
    server.once("error", () => {
      console.error("[startup] HTTP listener failed");
      process.exitCode = 1;
      void releasePhotoWriter().finally(() => mongoose.disconnect()).catch(() => {});
    });
  } catch {
    console.error(`[startup] Failed during ${stage}`);
    process.exitCode = 1;
    await releasePhotoWriter?.().catch(() => {});
    await mongoose.disconnect().catch(() => {});
  }
}

await start();
