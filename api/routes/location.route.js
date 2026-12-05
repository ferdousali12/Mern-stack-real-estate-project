import express from "express";
import {
  getCities,
  getCountries,
  getRegions,
} from "../controllers/location.controller.js";

const router = express.Router();

router.get("/countries", getCountries);
router.get("/regions", getRegions);
router.get("/cities", getCities);

export default router;
