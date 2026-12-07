import express from "express";
import {
  getUsers,
  updateUserRole,
  updateUserStatus,
} from "../controllers/admin.controller.js";
import {
  getCompanyApprovals,
  updateCompanyApproval,
} from "../controllers/company.controller.js";
import {
  getProviderApprovals,
  updateProviderApproval,
} from "../controllers/provider.controller.js";
import { getReports, updateReport } from "../controllers/report.controller.js";
import { requireRole, verifyUser } from "../middleware/auth.middleware.js";

const router = express.Router();

router.use(verifyUser, requireRole("admin"));
router.get("/users", getUsers);
router.patch("/users/:userId/role", updateUserRole);
router.patch("/users/:userId/status", updateUserStatus);
router.get("/reports", getReports);
router.patch("/reports/:id", updateReport);
router.get("/companies", getCompanyApprovals);
router.patch("/companies/:id/approval", updateCompanyApproval);
router.get("/providers", getProviderApprovals);
router.patch("/providers/:id/approval", updateProviderApproval);

export default router;
