import { searchCatalog } from "../services/catalog.service.js";
import { recordSearch, readHistory, deleteSearch } from "../services/history.service.js";

export async function search(req, res, next) {
	const { type } = req.params;
	const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
	if (!["movie", "tv", "person"].includes(type) || !query || query.length > 150) {
		return res.status(400).json({ message: "Invalid search" });
	}
	try {
		const results = await searchCatalog(type, query);
		if (!Array.isArray(results)) return res.status(502).json({ message: "Invalid search response" });
		if (results.length) await recordSearch(req.user._id, type, query);
		res.json({ success: true, content: results });
	} catch (err) {
		next(err);
	}
}

export async function getSearchHistory(req, res, next) {
	try {
		const content = await readHistory(req.user._id);
		if (!content) return res.status(409).json({ message: "History changed. Refresh to retry." });
		res.json({ success: true, content });
	} catch (err) {
		next(err);
	}
}

export async function removeItemFromSearchHistory(req, res, next) {
	try {
		const removed = await deleteSearch(req.user._id, req.params.id);
		if (!removed) return res.status(404).json({ message: "Entry not found" });
		res.json({ success: true });
	} catch (err) {
		next(err);
	}
}
