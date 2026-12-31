import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
	SocialError, overview, requestFriend, respondFriend, createGroup, changeGroup,
} from "../services/social.service.js";

const router = Router();
const invitations = rateLimit({ windowMs: 15 * 60_000, limit: 30, keyGenerator: req => String(req.user._id),
	message: { message: "Too many requests. Try again later." } });

function route(handler) {
	return async (req, res, next) => {
		try {
			const result = await handler(req, req.body ?? {});
			res.json(result ?? { success: true });
		} catch (error) {
			if (error instanceof SocialError) return res.status(error.status).json({ message: error.message });
			if (error.code === 11000) return res.status(409).json({ message: "Friend or request already exists." });
			if (error.name === "VersionError") return res.status(409).json({ message: "Group changed. Refresh first." });
			next(error);
		}
	};
}

router.get("/", route(req => overview(req.user, req.query.group)));
router.post("/friends", invitations, route((req, body) => requestFriend(req.user, body.username)));
router.post("/friends/:id", route((req, body) => respondFriend(req.user, req.params.id, body.action)));
router.post("/groups", invitations, route(async (req, body) => ({ id: await createGroup(req.user, body.name) })));
router.post("/groups/:id", route((req, body) => changeGroup(req.user, req.params.id, body)));

export default router;
