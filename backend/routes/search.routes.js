import express from "express";
import { search, getSearchHistory, removeItemFromSearchHistory } from "../controllers/search.controller.js";

const router = express.Router();
router.get("/history", getSearchHistory);
router.delete("/history/:id", removeItemFromSearchHistory);
router.post("/:type", search);
export default router;
