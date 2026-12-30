import { Router } from "express";
import { Room } from "../models/matchmaking.js";
import { User } from "../models/user.models.js";
import { changeRoom, createRoom, findRoom, suggestMovies, RoomError, snapshot } from "../services/room.service.js";

const router = Router();
const streams = new Map();
const online = code => new Set(Array.from(streams.get(code) ?? [], client => client.id));

// Stream only invalidations. Each client must authenticate again for its private snapshot.
function notify(code, endFor) {
	for (const client of streams.get(code) ?? []) {
		if (client.res.writableEnded || client.res.destroyed) continue;
		if (endFor === "all" || endFor === client.id) {
			client.res.end("data: refresh\n\n");
		} else if (!client.res.write("data: refresh\n\n")) client.res.end();
	}
}

function subscribe(req, res, code) {
	if (res.destroyed) return;
	const clients = streams.get(code) ?? new Set();
	const client = { id: String(req.user._id), res };
	if (Array.from(clients).filter(c => c.id === client.id).length >= 5) {
		throw new RoomError(429, "Too many open tabs.");
	}
	res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" });
	res.flushHeaders();
	clients.add(client);
	streams.set(code, clients);
	const heartbeat = setInterval(async () => {
		try {
			if (Date.now() >= req.sessionExpiresAt || !await User.exists({ _id: req.user._id, sessions: req.sessionId }) ||
				!await Room.exists({ code, "participants.user": req.user._id, status: { $ne: "closed" } })) {
				return res.end();
			}
			if (!res.writableEnded && !res.write("data: refresh\n\n")) res.end();
		} catch { res.end(); }
	}, 20000);
	res.once("close", () => {
		clearInterval(heartbeat);
		clients.delete(client);
		if (!clients.size) streams.delete(code);
		else if (![...clients].some(c => c.id === client.id)) notify(code);
	});
	notify(code);
}

function handle(handler) {
	return async (req, res, next) => {
		try {
			await handler(req, res, req.params.code?.toUpperCase());
		} catch (error) {
			if (!(error instanceof RoomError)) return next(error);
			res.status(error.status).json({ success: false, message: error.message });
		}
	};
}

router.param("code", (req, res, next, code) => {
	if (!/^[a-z0-9]{6}$/i.test(code)) return res.status(400).json({ message: "Enter a six-character code." });
	next();
});

router.get("/", handle(async (req, res) => {
	const rooms = await Room.find({ "participants.user": req.user._id }).sort({ updatedAt: -1 })
		.limit(20).select("code status updatedAt -_id").lean();
	res.json({ rooms });
}));

router.post("/", handle(async (req, res) => {
	const room = await createRoom(req.user);
	res.status(201).json({ code: room.code });
}));

router.get("/:code", handle(async (req, res, code) => {
	const room = await findRoom(code, req.user);
	res.json(snapshot(room, req.user, online(code)));
}));

router.get("/:code/suggestions", handle(async (req, res, code) => {
	const room = await findRoom(code, req.user);
	const suggestions = await suggestMovies(room);
	const latest = await findRoom(code, req.user);
	if (latest.__v !== room.__v) throw new RoomError(409, "Room changed. Refresh suggestions.");
	res.json({ version: room.__v, suggestions });
}));

router.get("/:code/events", handle(async (req, res, code) => {
	const room = await findRoom(code, req.user);
	if (room.status === "closed") return res.sendStatus(204);
	subscribe(req, res, code);
}));

router.post("/:code/:action", handle(async (req, res, code) => {
	const action = req.params.action;
	const room = await changeRoom(code, req.user, action, req.body ?? {});
	const endFor = action === "close" ? "all" : action === "leave" ? String(req.user._id) : undefined;
	notify(code, endFor);
	if (action === "leave") return res.sendStatus(204);
	res.json(snapshot(room, req.user, online(code)));
}));

export default router;
