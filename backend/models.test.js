import { test } from "node:test";
import assert from "node:assert/strict";
import { Types } from "mongoose";
import { Room, RoomMember, TasteProfile, Vote } from "./models/matchmaking.js";
import { User } from "./models/user.models.js";
import { recordSearch, readHistory, deleteSearch } from "./services/history.service.js";

const user = new Types.ObjectId();
const room = new Types.ObjectId();

test("room and preference schemas validate choices independently of existing accounts", async () => {
	const existing = User.hydrate({ _id: user, email: "a@example.org", username: "abc", password: "hash" });
	await existing.validate();
	const draft = new Room({ host: user, code: "abc123", candidateMovieIds: [1, 2] });
	await draft.validate();
	assert.equal(draft.status, "open");
	assert.equal(draft.code, "ABC123");
	draft.candidateMovieIds.push(1);
	await assert.rejects(draft.validate(), /candidateMovieIds/);
	await new RoomMember({ room, user }).validate();
	await new TasteProfile({ user, preferences: { languages: ["en"], maxRuntimeMinutes: 90 } }).validate();
	await assert.rejects(new RoomMember({ room, user, preferences: {
		likedGenres: [12], excludedGenres: [12],
	} }).validate(), /both liked and excluded/);
	await new Vote({ room, user, movieId: 123, choice: "yes" }).validate();
	await assert.rejects(new Vote({ room, user, movieId: -1, choice: "maybe" }).validate(), /movieId/);
});

test("unique index definitions scope profiles, membership and votes", () => {
	for (const [model, keys] of [[TasteProfile, ["user"]], [Room, ["code"]],
		[RoomMember, ["room", "user"]], [Vote, ["room", "movieId", "user"]]]) {
		const [index] = model.schema.indexes().find(([, opts]) => opts.unique);
		assert.deepEqual(Object.keys(index), keys);
	}
});

test("Mongoose casts history writes without adding nested IDs or losing event filters", async t => {
	const writes = [];
	t.mock.method(User.collection, "updateOne", async (filter, update) => {
		assert.deepEqual(filter._id, user);
		writes.push(update);
		return { modifiedCount: 1 };
	});
	await recordSearch(user, "movie", "Face/Off");
	const push = writes[0].$push.searchHistory;
	assert.equal(push.$slice, -100);
	const [entry] = push.$each;
	assert.ok(entry.eventId);
	assert.equal(entry._id, undefined);
	await deleteSearch(user, entry.eventId);
	assert.deepEqual(writes[1].$pull.searchHistory, { eventId: entry.eventId });
});

test("legacy history keeps duplicate titles distinct and refuses a concurrent overwrite", async t => {
	const legacy = { id: 5, image: null, title: "X", searchType: "movie", createdAt: new Date() };
	const original = [legacy, { ...legacy, searchType: "tv" }];
	t.mock.method(User.collection, "findOne", async (_, opts) => {
		assert.equal(opts.projection.searchHistory, 1);
		return { _id: user, searchHistory: original };
	});
	let matchedCount = 1;
	t.mock.method(User.collection, "updateOne", async filter => {
		assert.deepEqual(filter.searchHistory, original);
		return { matchedCount };
	});
	const entries = await readHistory(user);
	assert.equal(entries[0].searchType, "tv");
	assert.notEqual(entries[0].eventId, entries[1].eventId);
	matchedCount = 0;
	assert.equal(await readHistory(user), null);
});
