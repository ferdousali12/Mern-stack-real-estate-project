import express from "express";
import {
  confirmRentalAvailability,
  createListing,
  deleteListing,
  getListing,
  getListings,
  getMyListings,
  getPublicListing,
  revealListingPhone,
  toggleListingFeatured,
  updateListing,
  updateListingStatus,
  uploadListingImages,
} from "../controllers/listing.controller.js";
import {
  optionalUser,
  requireRole,
  verifyUser,
} from "../middleware/auth.middleware.js";
import { uploadImageMiddleware } from "../middleware/upload.middleware.js";
import { toggleFavorite } from "../controllers/favorite.controller.js";

const router = express.Router();

router.get("/", optionalUser, getListings);
router.get("/get", optionalUser, getListings);
router.get("/mine", verifyUser, getMyListings);
router.get("/:id/public", optionalUser, getPublicListing);
router.post("/:id/reveal-phone", revealListingPhone);
router.post("/:id/favorite", verifyUser, toggleFavorite);
router.get("/:id", optionalUser, getListing);
router.post(
  "/upload",
  verifyUser,
  requireRole("admin", "agent", "owner", "company"),
  uploadImageMiddleware,
  uploadListingImages,
);
router.post(
  "/create",
  verifyUser,
  requireRole("admin", "agent", "owner", "company"),
  createListing,
);
router.put(
  "/update/:id",
  verifyUser,
  requireRole("admin", "agent", "owner", "company"),
  updateListing,
);
router.patch(
  "/:id/availability",
  verifyUser,
  requireRole("admin", "agent", "owner", "company"),
  confirmRentalAvailability,
);
router.patch(
  "/:id/status",
  verifyUser,
  requireRole("admin", "agent", "owner", "company"),
  updateListingStatus,
);
router.patch(
  "/:id/feature",
  verifyUser,
  requireRole("admin"),
  toggleListingFeatured,
);
router.delete(
  "/delete/:id",
  verifyUser,
  requireRole("admin", "agent", "owner", "company"),
  deleteListing,
);

export default router;
