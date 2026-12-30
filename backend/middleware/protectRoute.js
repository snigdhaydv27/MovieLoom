import jwt from "jsonwebtoken";
import { User } from "../models/user.models.js";
import { ENV_VARS } from "../config/envVars.js";
import { cookieName } from "../utils/generateToken.js";

export async function protectRoute(req, res, next) {
	const unauthorized = () => res.status(401).json({ success: false, message: "Sign in required" });
	const token = req.cookies[cookieName];
	if (!token) return unauthorized();
	try {
		const { userId, jti, exp } = jwt.verify(token, ENV_VARS.JWT_SECRET, { algorithms: ["HS256"] });
		if (typeof userId !== "string" || !/^[a-f0-9]{24}$/.test(userId) || typeof jti !== "string") {
			return unauthorized();
		}
		req.user = await User.findOne({ _id: userId, sessions: jti }).select("email username image");
		if (!req.user) return unauthorized();
		req.sessionId = jti;
		req.sessionExpiresAt = exp * 1000;
		next();
	} catch (err) {
		if (err instanceof jwt.JsonWebTokenError) return unauthorized();
		next(err);
	}
}
