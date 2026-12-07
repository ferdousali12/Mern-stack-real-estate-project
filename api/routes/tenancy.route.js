import express from "express";
import {
  addTenancyDocument,
  createTenancy,
  getMyTenancies,
  getOwnedTenancies,
  getTenancy,
  removeTenancyDocument,
  updateTenancy,
} from "../controllers/tenancy.controller.js";
import { requireRole, verifyUser } from "../middleware/auth.middleware.js";

const router = express.Router();

router.get("/mine", verifyUser, getMyTenancies);
router.get("/owned", verifyUser, getOwnedTenancies);
router.post("/", verifyUser, requireRole("owner", "admin"), createTenancy);
router.get("/:id", verifyUser, getTenancy);
router.patch("/:id", verifyUser, requireRole("owner", "admin"), updateTenancy);
router.post("/:id/documents", verifyUser, addTenancyDocument);
router.delete(
  "/:id/documents/:documentId",
  verifyUser,
  requireRole("owner", "admin"),
  removeTenancyDocument,
);

export default router;
