import express from "express";
import {
  createMyCompany,
  getCompanyListings,
  getCompanyStats,
  getMyCompany,
  getPublicCompany,
  inviteCompanyMember,
  listPublicCompanies,
  removeCompanyMember,
  updateCompanyMember,
  updateMyCompany,
} from "../controllers/company.controller.js";
import { verifyUser } from "../middleware/auth.middleware.js";

const router = express.Router();

router.get("/", listPublicCompanies);
router.get("/me", verifyUser, getMyCompany);
router.post("/me", verifyUser, createMyCompany);
router.patch("/me", verifyUser, updateMyCompany);
router.get("/me/listings", verifyUser, getCompanyListings);
router.get("/me/stats", verifyUser, getCompanyStats);
router.post("/me/members", verifyUser, inviteCompanyMember);
router.patch("/me/members/:userId", verifyUser, updateCompanyMember);
router.delete("/me/members/:userId", verifyUser, removeCompanyMember);
router.get("/:id", getPublicCompany);

export default router;
