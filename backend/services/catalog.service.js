import { fetchFromTMDB } from "./tmdb.service.js";

async function list(path, params) {
	const { results } = await fetchFromTMDB(path, params);
	if (!Array.isArray(results)) throw new Error("Invalid catalog response");
	return results;
}

export function catalogService(type) {
	return {
		async trending() {
			const titles = await list("trending/" + type + "/day");
			return titles.length ? titles[Math.floor(Math.random() * titles.length)] : null;
		},
		byCategory: category => list(type + "/" + category, { page: 1 }),
		details: id => fetchFromTMDB(type + "/" + id),
		trailers: id => list(type + "/" + id + "/videos"),
		similar: id => list(type + "/" + id + "/similar", { page: 1 }),
	};
}

export async function searchCatalog(type, query) {
	const { results } = await fetchFromTMDB("search/" + type, { query, include_adult: false, page: 1 });
	return results;
}
