import express from "express";
import { getFavorites } from "../controllers/favorite.controller.js";
import { updateUser } from "../controllers/user.controller.js";
import { verifyUser } from "../middleware/auth.middleware.js";

const router = express.Router();

router.get("/favorites", verifyUser, getFavorites);
router.put("/:userId/update", verifyUser, updateUser);

export default router;
