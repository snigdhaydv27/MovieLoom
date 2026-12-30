import { Router } from "express";
import { getProfile, options, saveProfile, validPreferences } from "../services/profile.service.js";

const router = Router();

router.get("/", async (req, res, next) => {
	try {
		res.json({ success: true, options, ...await getProfile(req.user._id) });
	} catch (error) {
		next(error);
	}
});

router.put("/", async (req, res, next) => {
	const { preferences, version } = req.body ?? {};
	if (!Number.isSafeInteger(version) || version < 0 || !validPreferences(preferences)) {
		return res.status(400).json({ success: false, message: "Invalid preferences or version" });
	}
	try {
		const profile = await saveProfile(req.user._id, preferences, version);
		if (!profile) return res.status(409).json({ success: false, message: "Profile changed in another tab" });
		res.json({ success: true, ...profile });
	} catch (error) {
		next(error);
	}
});

export default router;
