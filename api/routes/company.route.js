import express from "express";
import {
  acceptCompanyInvites,
  createMyCompany,
  getCompanyInvites,
  getCompanyListings,
  getCompanyStats,
  getMyCompany,
  getPublicCompany,
  inviteCompanyMember,
  joinCompany,
  listPublicCompanies,
  removeCompanyMember,
  revokeCompanyInvite,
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
router.get("/me/invites", verifyUser, getCompanyInvites);
router.delete("/me/invites/:id", verifyUser, revokeCompanyInvite);
router.post("/me/members", verifyUser, inviteCompanyMember);
router.patch("/me/members/:userId", verifyUser, updateCompanyMember);
router.delete("/me/members/:userId", verifyUser, removeCompanyMember);
router.post("/join", verifyUser, joinCompany);
router.post("/accept-invites", verifyUser, acceptCompanyInvites);
router.get("/:id", getPublicCompany);

export default router;
