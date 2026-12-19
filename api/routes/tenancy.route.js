import express from "express";
import multer from "multer";
import {
  addTenancyDocument,
  createTenancy,
  downloadTenancyDocument,
  getMyTenancies,
  getOwnedTenancies,
  getTenancy,
  removeTenancyDocument,
  requireTenancyManager,
  updateTenancy,
} from "../controllers/tenancy.controller.js";
import { requireRole, verifyUser } from "../middleware/auth.middleware.js";
import { errorHandler } from "../error.js";

const router = express.Router();
const managerRole = requireRole("owner", "admin");
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 1, fieldSize: 1024 },
}).single("document");
const uploadDocument = (req, res, next) => upload(req, res, (err) => {
  if (err?.code === "LIMIT_FILE_SIZE") return next(errorHandler(413, "Documents must be 5 MB or smaller"));
  if (err) return next(errorHandler(400, "Choose one document and a name"));
  next();
});

router.use((req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
}, verifyUser);
router.get("/mine", getMyTenancies);
router.get("/owned", getOwnedTenancies);
router.post("/", managerRole, createTenancy);
router.get("/:id", getTenancy);
router.patch("/:id", managerRole, requireTenancyManager, updateTenancy);
router.post("/:id/documents", managerRole, requireTenancyManager, uploadDocument, addTenancyDocument);
router.get("/:id/documents/:documentId", downloadTenancyDocument);
router.delete("/:id/documents/:documentId", managerRole, requireTenancyManager, removeTenancyDocument);

export default router;
