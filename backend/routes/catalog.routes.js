import { Router } from "express";
import { protectRoute } from "../middleware/protectRoute.js";
import { catalogController } from "../controllers/catalog.controller.js";

const categories = {
	movie: ["now_playing", "popular", "top_rated", "upcoming"],
	tv: ["on_the_air", "airing_today", "popular", "top_rated"],
};

export function catalogRouter(type) {
	const router = Router();
	const catalog = catalogController(type);
	router.param("id", (req, res, next, id) => {
		if (!/^[1-9]\d{0,9}$/.test(id)) return res.status(400).json({ message: "Invalid ID" });
		next();
	});
	router.param("category", (req, res, next, category) => {
		if (!categories[type].includes(category)) return res.status(400).json({ message: "Unknown category" });
		next();
	});
	router.get("/trending", catalog.trending);
	router.get("/:category", catalog.category);
	router.get("/:id/trailers", protectRoute, catalog.trailers);
	router.get("/:id/details", protectRoute, catalog.details);
	router.get("/:id/similar", protectRoute, catalog.similar);
	return router;
}
