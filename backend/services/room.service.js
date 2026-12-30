import { randomInt } from "node:crypto";
import { Room } from "../models/matchmaking.js";
import { catalogService } from "./catalog.service.js";

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const catalog = catalogService("movie");
const participant = user => ({ user: user._id, username: user.username });
const member = (room, user) => room.participants.find(p => p.user.equals(user._id));
export class RoomError extends Error {
	constructor(status, message) {
		super(message);
		this.status = status;
	}
}

export async function createRoom(user) {
	for (let i = 0; i < 5; i++) {
		const code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join("");
		try {
			return await Room.create({ code, host: user._id, participants: [participant(user)] });
		} catch (error) {
			if (error.code !== 11000) throw error;
		}
	}
	throw new RoomError(503, "Please try creating a room again.");
}

export async function findRoom(code, user, joining = false) {
	const query = { code };
	if (!joining) query["participants.user"] = user._id;
	const room = await Room.findOne(query);
	if (!room) throw new RoomError(404, "Room unavailable. Check the invitation code.");
	return room;
}

async function movieDetails(id) {
	try {
		const data = await catalog.details(id);
		if (data.id !== id || !data.title) throw new Error();
		return { movieId: id, title: data.title, poster: data.poster_path,
			year: data.release_date?.slice(0, 4), runtime: data.runtime,
			original_language: data.original_language, genres: data.genres };
	} catch {
		throw new RoomError(502, "Could not load that movie. Try again.");
	}
}

// One bounded document lets a vote race safely with closure on standalone MongoDB.
// Retry against the latest snapshot, including authorization and phase checks.
export async function changeRoom(code, user, action, input = {}) {
	let candidate;
	for (let attempt = 0; attempt < 10; attempt++) {
		const room = await findRoom(code, user, action === "join");
		const me = member(room, user);
		const host = room.host.equals(user._id);
		const { movieId, choice } = input;
		if (action === "join" && me) return room;
		if (room.status === "closed") throw new RoomError(409, "This room is closed.");
		if (["start", "close", "remove"].includes(action) && !host) throw new RoomError(403, "Host only.");
		if (["join", "add", "remove", "start", "ready"].includes(action) && room.status !== "open") {
			throw new RoomError(409, "Voting has already started.");
		}
		switch (action) {
			case "join":
				if (room.participants.length >= 12) throw new RoomError(409, "Room is full.");
				room.participants.push(participant(user));
				break;
			case "ready":
				if (typeof input.ready !== "boolean") throw new RoomError(400, "Choose a ready status.");
				if (input.ready && (!room.movies.length || input.shortlistVersion !== room.shortlistVersion)) {
					throw new RoomError(409, "The room changed. Review the shortlist and try again.");
				}
				me.ready = input.ready;
				break;
			case "leave":
				if (host) throw new RoomError(409, "Close the room to end the session.");
				room.participants = room.participants.filter(p => !p.user.equals(user._id));
				break;
			case "add":
				if (!Number.isSafeInteger(movieId) || movieId < 1) throw new RoomError(400, "Invalid movie.");
				if (room.candidateMovieIds.includes(movieId)) return room;
				if (room.movies.length >= 10) throw new RoomError(409, "Shortlist is full.");
				candidate ??= await movieDetails(movieId);
				room.movies.push(candidate);
				room.candidateMovieIds.push(movieId);
				break;
			case "remove":
				if (!Number.isSafeInteger(movieId) || !room.candidateMovieIds.includes(movieId)) throw new RoomError(400, "Unknown movie.");
				room.movies = room.movies.filter(m => m.movieId !== movieId);
				room.candidateMovieIds.pull(movieId);
				break;
			case "start":
				if (!room.movies.length || room.participants.length < 2) {
					throw new RoomError(409, "Add a movie and invite at least one other person.");
				}
				room.status = "voting";
				break;
			case "vote":
				if (room.status !== "voting") throw new RoomError(409, "Voting has not started.");
				if (!Number.isSafeInteger(movieId) || !room.candidateMovieIds.includes(movieId) || !["yes", "no", "skip"].includes(choice)) {
					throw new RoomError(400, "Invalid movie or choice.");
				}
				me.ballots.set(String(movieId), choice);
				break;
			case "close":
				room.status = "closed";
				break;
			default: throw new RoomError(404, "Unknown room action.");
		}
		if (action === "add" || action === "remove") {
			room.shortlistVersion++;
			for (const participant of room.participants) participant.ready = false;
		}
		try {
			return await room.save();
		} catch (error) {
			if (error.name !== "VersionError") throw error;
		}
	}
	throw new RoomError(409, "The room is busy. Please retry.");
}

export function snapshot(room, user, online) {
	const me = member(room, user);
	const movies = room.movies.map(movie => {
		const key = String(movie.movieId);
		const counts = { yes: 0, no: 0, skip: 0 };
		for (const p of room.participants) {
			const choice = p.ballots.get(key);
			if (choice) counts[choice]++;
		}
		return { ...movie.toObject(), counts, choice: me.ballots.get(key) ?? null };
	});
	const best = Math.max(0, ...movies.map(m => m.counts.yes));
	return {
		shortlistVersion: room.shortlistVersion,
		code: room.code, status: room.status, version: room.__v, isHost: room.host.equals(user._id),
		participants: room.participants.map(p => ({
			username: p.username, host: p.user.equals(room.host), self: p.user.equals(user._id),
			ready: p.ready, online: room.status !== "closed" && online.has(String(p.user)), voted: p.ballots.size,
		})),
		movies, winners: room.status === "closed" && best ? movies.filter(m => m.counts.yes === best).map(m => m.title) : [],
	};
}
