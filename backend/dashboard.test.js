import test from "node:test";
import assert from "node:assert/strict";
import { Types } from "mongoose";
import { summarizeRooms } from "./services/dashboard.service.js";

test("dashboard counts tied rooms once and excludes undecided or ongoing results", () => {
	const user = new Types.ObjectId();
	const other = new Types.ObjectId();
	const room = {
		code: "ABC123", status: "closed", host: user,
		participants: [
			{ user, ballots: { 1: "yes", 2: "no", 3: "skip" } },
			{ user: other, ballots: { 2: "yes" } },
		],
		movies: [1, 2, 3].map(movieId => ({ movieId, title: "Film " + movieId, genres: [{ name: "Comedy" }] })),
	};
	const result = summarizeRooms([room, { ...room, status: "voting" },
		{ ...room, host: other, participants: [{ user }, { user: other }] }], user);
	assert.equal(result.hosted, 2);
	assert.equal(result.decided, 1);
	assert.equal(result.backed, 1);
	assert.deepEqual(result.recent.map(item => item.winners), [["Film 1", "Film 2"], [], []]);
	assert.deepEqual(result.votes, { yes: 2, no: 2, skip: 2 });
	assert.deepEqual(result.genres, [["Comedy", 2]]);
});
