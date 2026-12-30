import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import mongoose from "mongoose";
import { createApp } from "../app.js";
import { ENV_VARS } from "../config/envVars.js";
import { User } from "../models/user.models.js";
import { Room, RoomMember, Vote, TasteProfile } from "../models/matchmaking.js";
import { readHistory, recordSearch, deleteSearch } from "../services/history.service.js";

const dbName = "movieloom_test_" + randomUUID().replaceAll("-", "");
let server, base;
before(async () => {
	// Never use the application's Mongo URI or an existing database for this suite.
	const port = Number(process.env.TEST_MONGO_PORT);
	assert.ok(Number.isInteger(port) && port > 0 && port <= 65535, "Set TEST_MONGO_PORT to a local test MongoDB port");
	await mongoose.connect("mongodb://127.0.0.1:" + port + "/" + dbName, { serverSelectionTimeoutMS: 5000 });
	await Promise.all([User, Room, RoomMember, Vote, TasteProfile].map(model => model.init()));
	Object.assign(ENV_VARS, { JWT_SECRET: randomUUID(), NODE_ENV: "development", TRUST_PROXY_HOPS: 0,
		FRONTEND_URL: undefined, TMDB_API_KEY: "unused" });
	server = createApp().listen(0, "127.0.0.1");
	await once(server, "listening");
	base = "http://127.0.0.1:" + server.address().port + "/api/v1/auth/";
});

after(async () => {
	server?.close();
	try {
		if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) {
			await mongoose.connection.dropDatabase();
		}
	} finally {
		await mongoose.disconnect();
	}
});

test("signup persists a hashed password, login adds a session and logout revokes only its own cookie", async () => {
	const credentials = { email: "Person@example.org", username: "person", password: "temporary passphrase" };
	const post = (path, cookie = "") => fetch(base + path, {
		method: "POST", headers: { "Content-Type": "application/json", "X-MovieLoom": "1", cookie },
		body: JSON.stringify(credentials),
	});
	const check = async cookie => (await fetch(base + "authCheck", { headers: { cookie } })).status;
	const signup = await post("signup");
	assert.equal(signup.status, 201);
	const first = signup.headers.get("set-cookie").split(";")[0];
	const saved = await User.findOne({ email: credentials.email.toLowerCase() });
	assert.notEqual(saved.password, credentials.password);
	assert.equal((await post("signup")).status, 409);
	const login = await post("login");
	assert.equal(login.status, 200);
	const second = login.headers.get("set-cookie").split(";")[0];
	assert.equal(await check(first), 200);
	assert.equal((await post("logout", first)).status, 200);
	assert.equal(await check(first), 401);
	assert.equal(await check(second), 200);
});

test("legacy records acquire stable IDs and new searches enforce the history limit", async () => {
	const legacy = { id: 42, image: null, title: "Old", searchType: "movie", createdAt: new Date() };
	const { insertedId } = await User.collection.insertOne({
		email: "legacy@example.org", username: "legacy", password: "unused", searchHistory: [legacy, legacy],
	});
	const history = await readHistory(insertedId);
	assert.ok(history[0].eventId);
	assert.notEqual(history[0].eventId, history[1].eventId);
	assert.equal(await deleteSearch(insertedId, history[0].eventId), true);
	assert.deepEqual(await readHistory(insertedId), [history[1]]);
	for (let i = 0; i < 101; i++) await recordSearch(insertedId, "tv", String(i));
	const recent = await readHistory(insertedId);
	assert.equal(recent.length, 100);
	assert.equal(recent[0].title, "100");
	assert.equal(recent.at(-1).title, "1");
});

test("MongoDB indexes enforce room, membership, profile and concurrent vote uniqueness", async () => {
	const user = new mongoose.Types.ObjectId();
	const roomData = { host: user, code: "ABC123", candidateMovieIds: [1] };
	const { _id: room } = await Room.create(roomData);
	await assert.rejects(Room.create({ ...roomData, code: "abc123" }), { code: 11000 });
	await RoomMember.create({ room, user });
	await assert.rejects(RoomMember.create({ room, user }), { code: 11000 });
	await TasteProfile.create({ user, preferences: { likedGenres: [1] } });
	await assert.rejects(TasteProfile.create({ user, preferences: {} }), { code: 11000 });
	const votes = await Promise.allSettled(["yes", "no"].map(choice => Vote.create({ room, user, movieId: 1, choice })));
	assert.equal(votes.filter(v => v.status === "fulfilled").length, 1);
	assert.equal(votes.find(v => v.status === "rejected").reason.code, 11000);
	await Vote.create({ room, user: new mongoose.Types.ObjectId(), movieId: 1, choice: "skip" });
	assert.equal(await Vote.countDocuments({ room }), 2);
});

test("profile preferences are private, versioned, validated and resettable", async () => {
	const url = base.replace("/auth/", "/profile");
	const signup = async name => {
		const response = await fetch(base + "signup", { method: "POST", headers: {
			"Content-Type": "application/json", "X-MovieLoom": "1",
		}, body: JSON.stringify({ email: name + "@example.org", username: name, password: "test passphrase" }) });
		assert.equal(response.status, 201);
		return response.headers.get("set-cookie").split(";")[0];
	};
	const alice = await signup("alice");
	const bob = await signup("bob");
	const read = async cookie => (await fetch(url, { headers: { cookie } })).json();
	const update = (cookie, preferences, version) => fetch(url, { method: "PUT", headers: {
		cookie, "Content-Type": "application/json", "X-MovieLoom": "1",
	}, body: JSON.stringify({ preferences, version }) });
	assert.equal((await fetch(url)).status, 401);
	const original = await read(alice);
	assert.equal(original.version, 0);
	const prefs = { likedGenres: [28], excludedGenres: [27], languages: ["hi", "en"], maxRuntimeMinutes: 125 };
	assert.equal((await update("", prefs, 0)).status, 401);
	for (const bad of [{ excludedGenres: [28] }, { languages: ["xx"] }, { likedGenres: ["28"] },
		{ likedGenres: [28, 28] }, { maxRuntimeMinutes: -1 }, { user: "bob" }]) {
		assert.equal((await update(alice, { ...prefs, ...bad }, 0)).status, 400);
	}
	const writes = await Promise.all([update(alice, prefs, 0), update(alice, prefs, 0)]);
	assert.deepEqual(writes.map(r => r.status).sort(), [200, 409]);
	const saved = await read(alice);
	assert.equal(saved.version, 1);
	assert.deepEqual(saved.preferences, prefs);
	assert.deepEqual(await read(bob), original);
	assert.equal((await update(alice, original.preferences, 1)).status, 200);
	assert.deepEqual((await read(alice)).preferences, original.preferences);
	assert.equal((await update(alice, prefs, 1)).status, 409);
});
