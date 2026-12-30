import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { User } from "../models/user.models.js";

const dummyHash = bcrypt.hashSync(randomUUID(), 10);
const caseInsensitive = { locale: "en", strength: 2 };

export async function register({ email, username, password }) {
	if (await User.exists({ email }).collation(caseInsensitive)) return null;
	const sessionId = randomUUID();
	const user = await User.create({
		email, username, password: await bcrypt.hash(password, 10), sessions: [sessionId],
		image: "/profile" + (1 + Math.floor(Math.random() * 3)) + ".jpg",
	});
	return { user, sessionId };
}

export async function authenticate({ email, password }) {
	// Prefer exact matches for accounts registered before normalization.
	let user = await User.findOne({ email });
	if (!user) user = await User.findOne({ email }).collation(caseInsensitive);
	const matches = await bcrypt.compare(password, user?.password ?? dummyHash);
	if (!matches || !user) return null;

	const sessionId = randomUUID();
	const result = await User.updateOne({ _id: user._id }, {
		$push: { sessions: { $each: [sessionId], $slice: -10 } },
	});
	return result.matchedCount ? { user, sessionId } : null;
}

export function revokeSession(userId, sessionId) {
	return User.updateOne({ _id: userId }, { $pull: { sessions: sessionId } });
}
