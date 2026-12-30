import { randomUUID } from "node:crypto";
import { User } from "../models/user.models.js";

export async function recordSearch(userId, type, query) {
	const entry = { eventId: randomUUID(), title: query, searchType: type, createdAt: new Date() };
	await User.updateOne({ _id: userId }, {
		$push: { searchHistory: { $each: [entry], $slice: -100 } },
	}, { runValidators: true });
}

export async function readHistory(userId) {
	const user = await User.findById(userId).select("searchHistory").lean();
	const original = user?.searchHistory ?? [];
	const entries = original.map(item => item.eventId ? item : { ...item, eventId: randomUUID() });
	if (entries.some((entry, i) => entry !== original[i])) {
		// Compare raw documents in their original BSON field order. Schema casting
		// can reorder legacy keys and make an unchanged array fail equality.
		const result = await User.collection.updateOne(
			{ _id: user._id, searchHistory: original }, { $set: { searchHistory: entries } }
		);
		if (!result.matchedCount) return null;
	}
	return entries.reverse();
}

export async function deleteSearch(userId, eventId) {
	const result = await User.updateOne({ _id: userId }, { $pull: { searchHistory: { eventId } } });
	return result.modifiedCount > 0;
}
