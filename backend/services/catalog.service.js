import { fetchFromTMDB } from "./tmdb.service.js";

async function list(path, params) {
	const { results } = await fetchFromTMDB(path, params);
	if (!Array.isArray(results)) throw new Error("Invalid catalog response");
	return results;
}

// Each router can request only its four allowed categories and daily trending.
// Share the pending fetch, then keep successful nonempty lists for five minutes.
export function catalogService(type, { now = Date.now, ttlMs = 300_000 } = {}) {
	const cache = new Map();
	function publicList(path, params) {
		const hit = cache.get(path);
		if (hit && now() < hit.expiresAt) return hit.promise;

		const entry = { expiresAt: Infinity };
		entry.promise = list(path, params).then(titles => {
			if (titles.length) entry.expiresAt = now() + ttlMs;
			else cache.delete(path);
			return titles;
		}).catch(error => {
			cache.delete(path);
			throw error;
		});
		cache.set(path, entry);
		return entry.promise;
	}

	return {
		async trending() {
			const titles = await publicList("trending/" + type + "/day");
			return titles.length ? titles[Math.floor(Math.random() * titles.length)] : null;
		},
		byCategory: category => publicList(type + "/" + category, { page: 1 }),
		details: id => fetchFromTMDB(type + "/" + id),
		trailers: id => list(type + "/" + id + "/videos"),
		similar: id => list(type + "/" + id + "/similar", { page: 1 }),
	};
}

export async function searchCatalog(type, query) {
	const { results } = await fetchFromTMDB("search/" + type, { query, include_adult: false, page: 1 });
	return results;
}
