import jwt from "jsonwebtoken";
import { ENV_VARS } from "../config/envVars.js";

export const cookieName = "movieloom-session";
const production = ENV_VARS.NODE_ENV === "production";
export const cookieOptions = {
	httpOnly: true, secure: production, sameSite: production ? "none" : "strict", path: "/",
};

export function generateTokenAndSetCookie(userId, sessionId, res) {
	const token = jwt.sign({ userId, jti: sessionId }, ENV_VARS.JWT_SECRET, { expiresIn: "15d" });
	res.cookie(cookieName, token, { ...cookieOptions, maxAge: 15 * 86400000 });
}
