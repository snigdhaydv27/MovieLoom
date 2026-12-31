import { dashboard } from "./services/dashboard.service.js";
import socialRoutes from "./routes/social.routes.js";
import express from "express";
import cookieParser from "cookie-parser";
import { fileURLToPath } from "node:url";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import authRoutes from "./routes/auth.routes.js";
import { catalogRouter } from "./routes/catalog.routes.js";
import roomRoutes from "./routes/room.routes.js";
import profileRoutes from "./routes/profile.routes.js";
import searchRoutes from "./routes/search.routes.js";
import { ENV_VARS } from "./config/envVars.js";
import { protectRoute } from "./middleware/protectRoute.js";

function limiter(limit, windowMs) {
	return rateLimit({
		limit, windowMs, standardHeaders: "draft-7", legacyHeaders: false,
		message: { success: false, message: "Too many requests. Try again later." },
	});
}

export function createApp() {
	const app = express();
	const production = ENV_VARS.NODE_ENV === "production";
	const origins = new Set(production ? [] : ["http://localhost:5173", "http://localhost:3000"]);
	if (ENV_VARS.FRONTEND_URL) {
		const url = new URL(ENV_VARS.FRONTEND_URL);
		if (production && url.protocol !== "https:") throw new Error("FRONTEND_URL requires HTTPS");
		origins.add(url.origin);
	}
	if (ENV_VARS.TRUST_PROXY_HOPS) app.set("trust proxy", ENV_VARS.TRUST_PROXY_HOPS);
	app.use(helmet({
		crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
		contentSecurityPolicy: { directives: {
			"img-src": ["'self'", "data:", "https://image.tmdb.org"],
			"script-src": ["'self'", "https://www.youtube.com", "https://s.ytimg.com"],
			"frame-src": ["https://www.youtube.com"],
			"upgrade-insecure-requests": production ? [] : null,
		} },
	}));
	const generalLimit = limiter(180, 60000);
	// Twelve participants on one network may each refresh once per broadcast.
	const snapshotLimit = limiter(1500, 60000);
	app.use("/api", (req, res, next) => {
		res.set("Cache-Control", "no-store");
		const origin = req.get("Origin");
		const sameOrigin = origin === (production ? "https" : req.protocol) + "://" + req.get("host");
		if (origin && !sameOrigin && !origins.has(origin)) {
			return res.status(403).json({ success: false, message: "Untrusted origin" });
		}
		// A custom header forces cross-origin browser writes through CORS preflight.
		if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.get("X-MovieLoom") !== "1") {
			return res.status(403).json({ success: false, message: "Missing request header" });
		}
		next();
	}, cors({ origin: [...origins], credentials: true }), (req, res, next) => {
		const snapshot = req.method === "GET" && /^\/v1\/rooms\/[a-z0-9]{6}$/i.test(req.path);
		return (snapshot ? snapshotLimit : generalLimit)(req, res, next);
	});
	app.use("/api/v1/auth/login", limiter(15, 900000));
	app.use("/api/v1/auth/signup", limiter(6, 900000));
	app.use("/api/v1/search", limiter(40, 60000));
	app.use(express.json({ limit: "8kb" }), cookieParser());
	app.use("/api/v1/auth", authRoutes);
	app.use("/api/v1/movie", catalogRouter("movie"));
	app.use("/api/v1/tv", catalogRouter("tv"));
	app.get("/api/v1/rooms/:code/suggestions", limiter(12, 60000));
	app.post("/api/v1/rooms", limiter(10, 60000));
	app.post("/api/v1/rooms/:code/join", limiter(15, 60000));
	app.use("/api/v1/rooms", protectRoute, roomRoutes);
	app.get("/api/v1/dashboard", protectRoute, async (req, res, next) => {
		try {
			res.json(await dashboard(req.user._id));
		} catch (error) {
			next(error);
		}
	});
	app.use("/api/v1/social", protectRoute, socialRoutes);
	app.use("/api/v1/profile", protectRoute, profileRoutes);
	app.use("/api/v1/search", protectRoute, searchRoutes);
	app.use("/api", (req, res) => res.status(404).json({ success: false, message: "Unknown endpoint" }));
	if (production) {
		const dist = fileURLToPath(new URL("../frontend/dist/", import.meta.url));
		app.use(express.static(dist));
		app.get("*", (req, res) => res.sendFile("index.html", { root: dist }));
	}
	app.use((err, req, res, next) => {
		if (res.headersSent) return next(err);
		const status = [400, 413, 415].includes(err.status) ? err.status : 500;
		res.status(status).json({ success: false, message: status === 500 ? "Server error" : "Invalid request" });
	});
	return app;
}
