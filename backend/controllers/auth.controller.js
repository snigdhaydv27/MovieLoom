import { register, authenticate, revokeSession } from "../services/auth.service.js";
import { generateTokenAndSetCookie, cookieName, cookieOptions } from "../utils/generateToken.js";

const publicUser = ({ _id, email, username, image }) => ({ _id, email, username, image });
const fail = (res, status, message) => res.status(status).json({ success: false, message });

function credentials(body) {
	if (typeof body?.email !== "string" || typeof body.password !== "string") return null;
	const email = body.email.trim();
	if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !body.password) return null;
	return { email, password: body.password };
}

export async function signup(req, res, next) {
	const input = credentials(req.body);
	if (!input || typeof req.body.username !== "string") return fail(res, 400, "Invalid signup details");
	const username = req.body.username.trim();
	if (username.length < 3 || username.length > 40 || /[\x00-\x1f]/.test(username)) {
		return fail(res, 400, "Username must be 3 to 40 characters");
	}
	const { password } = input;
	if (password.trim().length < 12 || Buffer.byteLength(password) > 72) {
		return fail(res, 400, "Use at least 12 characters and at most 72 bytes for your password");
	}
	const email = input.email.toLowerCase();
	const conflict = () => fail(res, 409, "Email or username unavailable");
	try {
		const session = await register({ email, username, password });
		if (!session) return conflict();
		const { user, sessionId } = session;
		generateTokenAndSetCookie(user._id, sessionId, res);
		res.status(201).json({ success: true, user: publicUser(user) });
	} catch (err) {
		if (err.code === 11000) return conflict();
		next(err);
	}
}

export async function login(req, res, next) {
	const input = credentials(req.body);
	const invalid = () => fail(res, 401, "Invalid credentials");
	if (!input) return invalid();
	try {
		const session = await authenticate(input);
		if (!session) return invalid();
		const { user, sessionId } = session;
		generateTokenAndSetCookie(user._id, sessionId, res);
		res.json({ success: true, user: publicUser(user) });
	} catch (err) {
		next(err);
	}
}

export async function logout(req, res, next) {
	try {
		await revokeSession(req.user._id, req.sessionId);
		res.clearCookie(cookieName, cookieOptions);
		res.json({ success: true });
	} catch (err) {
		next(err);
	}
}

export function authCheck(req, res) {
	res.json({ success: true, user: publicUser(req.user) });
}
