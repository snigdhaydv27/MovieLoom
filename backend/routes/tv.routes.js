import express from "express";
import {
	getSimilarTvs,
	getTrendingTv,
	getTvDetails,
	getTvsByCategory,
	getTvTrailers,
} from "../controllers/tv.controller.js";
import { protectRoute } from "../middleware/protectRoute.js";

const router = express.Router();

router.param("id", (req, res, next, id) => {
	if (!/^[1-9]\d{0,9}$/.test(id)) return res.status(400).json({ message: "Invalid ID" });
	next();
});
router.param("category", (req, res, next, category) => {
	if (!['on_the_air', 'airing_today', 'popular', 'top_rated'].includes(category)) return res.status(400).json({ message: "Unknown category" });
	next();
});

// Public routes - anyone can browse
router.get("/trending", getTrendingTv);
router.get("/:category", getTvsByCategory);

// Protected routes - require authentication to view details
router.get("/:id/trailers", protectRoute, getTvTrailers);
router.get("/:id/details", protectRoute, getTvDetails);
router.get("/:id/similar", protectRoute, getSimilarTvs);

export default router;
