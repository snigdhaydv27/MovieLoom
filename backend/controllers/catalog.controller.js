import { catalogService } from "../services/catalog.service.js";

export function catalogController(type) {
	const catalog = catalogService(type);
	function respond(load, field = "content", allowMissing = false) {
		return async (req, res) => {
			try {
				const data = await load(req.params);
				if (data === null) return res.status(503).json({ message: "No trending titles" });
				res.json({ success: true, [field]: data });
			} catch (err) {
				if (allowMissing && err.response?.status === 404) return res.status(404).send(null);
				res.status(500).json({ success: false, message: "Internal Server Error" });
			}
		};
	}
	return {
		trending: respond(() => catalog.trending()),
		category: respond(({ category }) => catalog.byCategory(category)),
		details: respond(({ id }) => catalog.details(id), "content", true),
		trailers: respond(({ id }) => catalog.trailers(id), "trailers", true),
		similar: respond(({ id }) => catalog.similar(id), "similar"),
	};
}
