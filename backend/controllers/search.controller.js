import { randomUUID } from "node:crypto";
import { User } from "../models/user.models.js";
import { fetchFromTMDB } from "../services/tmdb.service.js";

export async function search(req, res, next) {
	const { type } = req.params;
	const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
	if (!["movie", "tv", "person"].includes(type) || !query || query.length > 150) {
		return res.status(400).json({ message: "Invalid search" });
	}
	try {
		const { results } = await fetchFromTMDB("https://api.themoviedb.org/3/search/" + type,
			{ query, include_adult: false, language: "en-US", page: 1 });
		if (!Array.isArray(results)) return res.status(502).json({ message: "Invalid search response" });
		if (results.length) {
			const entry = { eventId: randomUUID(), title: query, searchType: type, createdAt: new Date() };
			await User.updateOne({ _id: req.user._id }, {
				$push: { searchHistory: { $each: [entry], $slice: -100 } },
			});
		}
		res.json({ success: true, content: results });
	} catch (err) {
		next(err);
	}
}

export async function getSearchHistory(req, res, next) {
	try {
		const { searchHistory } = await User.findById(req.user._id).select("+searchHistory").lean();
		// Assign IDs to legacy entries once. Never overwrite a concurrent search or deletion.
		const content = searchHistory.map(entry => entry.eventId ? entry : { ...entry, eventId: randomUUID() });
		if (content.some((entry, i) => entry !== searchHistory[i])) {
			const result = await User.updateOne({ _id: req.user._id, searchHistory }, { $set: { searchHistory: content } });
			if (!result.matchedCount) return res.status(409).json({ message: "History changed. Refresh to retry." });
		}
		res.json({ success: true, content: content.reverse() });
	} catch (err) {
		next(err);
	}
}

export async function removeItemFromSearchHistory(req, res, next) {
	try {
		const result = await User.updateOne({ _id: req.user._id }, {
			$pull: { searchHistory: { eventId: req.params.id } },
		});
		if (!result.modifiedCount) return res.status(404).json({ message: "Entry not found" });
		res.json({ success: true });
	} catch (err) {
		next(err);
	}
}
