import express from "express";
import { getRates } from "../controllers/exchangeRate.controller.js";

const router = express.Router();

router.get("/", getRates);

export default router;
