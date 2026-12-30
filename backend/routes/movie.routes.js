import express from "express";
import {
	getMovieDetails,
	getMoviesByCategory,
	getMovieTrailers,
	getSimilarMovies,
	getTrendingMovie,
} from "../controllers/movie.controller.js";
import { protectRoute } from "../middleware/protectRoute.js";

const router = express.Router();

router.param("id", (req, res, next, id) => {
	if (!/^[1-9]\d{0,9}$/.test(id)) return res.status(400).json({ message: "Invalid ID" });
	next();
});
router.param("category", (req, res, next, category) => {
	if (!['now_playing', 'popular', 'top_rated', 'upcoming'].includes(category)) return res.status(400).json({ message: "Unknown category" });
	next();
});

// Public routes - anyone can browse
router.get("/trending", getTrendingMovie);
router.get("/:category", getMoviesByCategory);

// Protected routes - require authentication to view details
router.get("/:id/trailers", protectRoute, getMovieTrailers);
router.get("/:id/details", protectRoute, getMovieDetails);
router.get("/:id/similar", protectRoute, getSimilarMovies);

export default router;
