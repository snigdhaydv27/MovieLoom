import { randomUUID } from "node:crypto";
import { User } from "../models/user.models.js";
import bcrypt from "bcryptjs";
import { generateTokenAndSetCookie, cookieName, cookieOptions } from "../utils/generateToken.js";

// Keep missing-account logins on the same bcrypt path.
const dummyHash = bcrypt.hashSync(randomUUID(), 10);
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
		if (await User.exists({ email }).collation({ locale: "en", strength: 2 })) return conflict();
		const sessionId = randomUUID();
		const user = await User.create({
			email, username, password: await bcrypt.hash(password, 10), sessions: [sessionId],
			image: "/profile" + (1 + Math.floor(Math.random() * 3)) + ".jpg",
		});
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
		// Preserve exact matches for accounts registered before normalization.
		let user = await User.findOne({ email: input.email });
		if (!user) user = await User.findOne({ email: input.email }).collation({ locale: "en", strength: 2 });
		const matches = await bcrypt.compare(input.password, user?.password ?? dummyHash);
		if (!matches || !user) return invalid();
		const sessionId = randomUUID();
		const result = await User.updateOne({ _id: user._id }, {
			$push: { sessions: { $each: [sessionId], $slice: -10 } },
		});
		if (!result.matchedCount) return invalid();
		generateTokenAndSetCookie(user._id, sessionId, res);
		res.json({ success: true, user: publicUser(user) });
	} catch (err) {
		next(err);
	}
}

export async function logout(req, res, next) {
	try {
		await User.updateOne({ _id: req.user._id }, { $pull: { sessions: req.sessionId } });
		res.clearCookie(cookieName, cookieOptions);
		res.json({ success: true });
	} catch (err) {
		next(err);
	}
}

export function authCheck(req, res) {
	res.json({ success: true, user: publicUser(req.user) });
}
