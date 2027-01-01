import express from "express";
import { getFavorites } from "../controllers/favorite.controller.js";
import { updateUser } from "../controllers/user.controller.js";
import {
  addSavedSearch,
  deleteSavedSearch,
  getSavedSearches,
} from "../controllers/savedSearch.controller.js";
import { verifyUser } from "../middleware/auth.middleware.js";
import { privateAccountResponse, sameOriginAccountWrite } from "../middleware/accountRequest.middleware.js";

const router = express.Router();

router.use(privateAccountResponse, sameOriginAccountWrite);
router.get("/favorites", verifyUser, getFavorites);
router.get("/saved-searches", verifyUser, getSavedSearches);
router.post("/saved-searches", verifyUser, addSavedSearch);
router.delete("/saved-searches/:id", verifyUser, deleteSavedSearch);
router.put("/:userId/update", verifyUser, updateUser);

export default router;
