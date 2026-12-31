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

test("two live clients join, nominate, reconnect, vote concurrently and close a room", { timeout: 15000 }, async t => {
	const { default: axios } = await import("axios");
	t.mock.method(axios, "get", async url => {
		if (url.endsWith("/popular") || url.endsWith("/top_rated")) {
			return { status: 200, data: { results: [42, 43, 44].map(id => ({ id, genre_ids: [28] })) } };
		}
		const id = Number(url.split("/").at(-1));
		return { status: 200, data: { id, title: id === 42 ? "A film" : "Alternative",
			genres: [{ id: 28, name: "Action" }], runtime: id === 43 ? 90 : 140 } };
	});
	const roomServer = createApp().listen(0, "127.0.0.1");
	await once(roomServer, "listening");
	t.after(() => roomServer.close());
	const base = "http://127.0.0.1:" + roomServer.address().port + "/api/v1/auth/";
	const root = base.replace("/auth/", "/rooms");
	const headers = cookie => ({ cookie, "Content-Type": "application/json", "X-MovieLoom": "1" });
	const signup = async username => {
		const res = await fetch(base + "signup", { method: "POST", headers: headers(""),
			body: JSON.stringify({ username, email: username + "@example.org", password: "room test passphrase" }) });
		assert.equal(res.status, 201);
		return res.headers.get("set-cookie").split(";")[0];
	};
	const host = await signup("host");
	const guest = await signup("guest");
	const outsider = await signup("outsider");
	const { code } = await (await fetch(root, { method: "POST", headers: headers(host) })).json();
	assert.match(code, /^[A-Z0-9]{6}$/);
	const url = root + "/" + code.toLowerCase();
	const post = (cookie, action, body = {}) => fetch(url + "/" + action, {
		method: "POST", headers: headers(cookie), body: JSON.stringify(body),
	});
	const get = cookie => fetch(url, { headers: headers(cookie) });
	const stream = async cookie => {
		const controller = new AbortController();
		t.after(() => controller.abort());
		const res = await fetch(url + "/events", { headers: headers(cookie), signal: controller.signal });
		assert.equal(res.status, 200);
		const reader = res.body.getReader();
		const receive = async () => {
			const { value } = await reader.read();
			assert.match(new TextDecoder().decode(value), /data: refresh/);
		};
		await receive();
		const waitForEnd = async () => {
			while (!(await reader.read()).done) { /* drain pending notifications */ }
		};
		return { receive, waitForEnd, abort: () => controller.abort() };
	};
	assert.equal((await get(guest)).status, 404);
	assert.equal((await get("")).status, 401);
	assert.equal((await post(host, "start")).status, 409);
	const first = await stream(host);
	assert.equal((await post(guest, "join")).status, 200);
	await first.receive();
	await post(guest, "join");
	const second = await stream(guest);
	const state = async cookie => (await get(cookie)).json();
	assert.equal((await state(host)).participants.length, 2);
	assert.ok((await state(host)).participants.every(p => p.online));
	assert.equal((await post(guest, "start")).status, 403);
	assert.equal((await post(outsider, "add", { movieId: 42 })).status, 404);
	assert.equal((await post(host, "vote", { movieId: 42, choice: "yes" })).status, 409);
	assert.equal((await post(host, "add", { movieId: 42 })).status, 200);
	await second.receive();
	const suggestions = cookie => fetch(url + "/suggestions", { headers: headers(cookie) });
	assert.equal((await suggestions(outsider)).status, 404);
	assert.equal((await suggestions(host)).status, 400);
	const saveProfile = await fetch(base.replace("/auth/", "/profile"), {
		method: "PUT", headers: headers(guest), body: JSON.stringify({ version: 0,
			preferences: { likedGenres: [28], excludedGenres: [], languages: [], maxRuntimeMinutes: 100 } }),
	});
	assert.equal(saveProfile.status, 200);
	assert.equal((await post(guest, "taste", { enabled: true })).status, 200);
	const group = await state(host);
	assert.equal(group.usingTaste, false);
	assert.equal(group.profileCount, 1);
	assert.equal(group.rankings[0].status, "conflict");
	assert.ok(!JSON.stringify(group).includes("likedGenres"));
	const picks = (await (await suggestions(host)).json()).suggestions;
	assert.deepEqual(picks.map(m => m.movieId), [43]);
	assert.equal((await post(guest, "taste", { enabled: false })).status, 200);
	assert.equal((await state(host)).profileCount, 0);
	await post(guest, "taste", { enabled: true });
	const { shortlistVersion } = await state(host);
	const ready = cookie => post(cookie, "ready", { ready: true, shortlistVersion });
	const signals = await Promise.all([ready(host), ready(guest)]);
	assert.deepEqual(signals.map(r => r.status), [200, 200]);
	assert.ok((await state(host)).participants.every(p => p.ready));
	assert.equal((await fetch(url + "/events", { headers: headers(outsider) })).status, 404);
	assert.equal((await post(guest, "remove", { movieId: 42 })).status, 403);
	await post(host, "remove", { movieId: 42 });
	assert.equal((await state(host)).movies.length, 0);
	await post(guest, "add", { movieId: 42 });
	assert.ok((await state(host)).participants.every(p => !p.ready));
	assert.equal((await ready(guest)).status, 409);
	await post(outsider, "join");
	const leaving = await stream(outsider);
	assert.equal((await post(outsider, "leave")).status, 204);
	await leaving.waitForEnd();
	assert.equal((await get(outsider)).status, 404);
	assert.equal((await post(host, "start")).status, 200);
	assert.equal((await post(outsider, "join")).status, 409);
	assert.equal((await post(host, "vote", { movieId: 12, choice: "yes" })).status, 400);
	const vote = (cookie, choice) => post(cookie, "vote", { movieId: 42, choice });
	const responses = await Promise.all([vote(host, "yes"), vote(guest, "no")]);
	assert.deepEqual(responses.map(r => r.status), [200, 200]);
	second.abort();
	await stream(guest);
	const current = await state(guest);
	assert.equal(current.rankings[0].status, "conflict");
	assert.equal(current.movies[0].choice, "no");
	assert.deepEqual(current.movies[0].counts, { yes: 1, no: 1, skip: 0 });
	assert.ok(!JSON.stringify(current).includes("ballots"));
	assert.equal((await vote(guest, "yes")).status, 200);
	assert.equal((await state(host)).rankings[0].score, 100);
	assert.equal((await post(guest, "close")).status, 403);
	const final = await (await post(host, "close")).json();
	await first.waitForEnd();
	assert.ok(final.participants.every(p => !p.online));
	assert.equal(final.profileCount, 0);
	assert.deepEqual(final.rankings, []);
	assert.deepEqual(final.winners, ["A film"]);
	assert.equal(final.movies[0].counts.yes, 2);
	assert.equal((await vote(guest, "skip")).status, 409);
	assert.equal((await state(guest)).status, "closed");
	assert.equal((await post(guest, "leave")).status, 409);
	assert.equal((await post(outsider, "join")).status, 409);
	const list = await (await fetch(root, { headers: headers(guest) })).json();
	assert.equal(list.rooms[0].code, code);
	assert.equal(list.rooms[0].status, "closed");

	const stats = cookie => fetch(base.replace("/auth/", "/dashboard"), { headers: headers(cookie) });
	assert.equal((await stats("")).status, 401);
	assert.deepEqual((await (await stats(outsider)).json()).recent, []);
	const result = await (await stats(guest)).json();
	assert.deepEqual(result.votes, { yes: 1, no: 0, skip: 0 });
	assert.equal(result.backed, 1);
	assert.deepEqual(result.recent, [{ code, status: "closed", members: 2, winners: ["A film"] }]);
});

test("private social groups, invitations, scheduling and shared viewing history", async t => {
	const { default: axios } = await import("axios");
	t.mock.method(axios, "get", async () => ({ status: 200, data: { id: 42, title: "A film" } }));
	const socialServer = createApp().listen(0, "127.0.0.1");
	await once(socialServer, "listening");
	t.after(() => socialServer.close());
	const base = "http://127.0.0.1:" + socialServer.address().port + "/api/v1/auth/";
	const root = base.replace("/auth/", "/social");
	async function account(username) {
		const response = await fetch(base + "signup", { method: "POST",
			headers: { "Content-Type": "application/json", "X-MovieLoom": "1" },
			body: JSON.stringify({ username, email: username + "@example.org", password: "social test passphrase" }) });
		assert.equal(response.status, 201);
		const cookie = response.headers.get("set-cookie").split(";")[0];
		return async (path = "", body, expected = 200) => {
			const res = await fetch(root + path, {
				method: body ? "POST" : "GET", body: JSON.stringify(body),
				headers: { cookie, "Content-Type": "application/json", "X-MovieLoom": "1" },
			});
			const data = await res.json();
			assert.equal(res.status, expected, JSON.stringify(data));
			return data;
		};
	}
	assert.equal((await fetch(root)).status, 401);
	const alice = await account("socialAlice"), bob = await account("bobby"), eve = await account("eve");
	await alice("/friends", { username: "socialAlice" }, 404);
	await alice("/friends", { username: "bobby" });
	await bob("/friends", { username: "socialAlice" }, 409);
	const request = (await bob()).connections[0];
	assert.equal(request.state, "received");
	const link = "/friends/" + request.id;
	await alice(link, { action: "accept" }, 404);
	await eve(link, { action: "accept" }, 404);
	const { id } = await alice("/groups", { name: "Weekend" });
	const path = "/groups/" + id;
	const invite = { action: "invite", username: "bobby" };
	await alice(path, invite, 403);
	await bob(link, { action: "accept" });
	await alice(path, invite);
	assert.equal((await bob()).invitations[0].from, "socialAlice");
	await bob("?group=" + id, undefined, 404);
	await eve(path, { action: "join" }, 404);
	await alice(path, { action: "revoke", username: "bobby" });
	await bob(path, { action: "join" }, 404);
	await alice(path, invite);
	await bob(path, { action: "join" });
	await bob(path, { action: "invite", username: "eve" }, 403);
	const group = (await alice()).group;
	assert.deepEqual(group.members, ["socialAlice", "bobby"]);
	const add = { action: "add", version: group.version, movieId: 42, title: "Fake" };
	await alice(path, add);
	await bob(path, add, 409);
	const state = await bob();
	assert.equal(state.groups[0].unread, true);
	assert.equal(state.group.queue[0].title, "A film");
	assert.ok(!JSON.stringify(state).includes("@example.org"));
	await bob(path, { ...add, version: state.group.version }, 409);
	await bob(path, { action: "seen", version: state.group.version });
	assert.equal((await bob()).groups[0].unread, false);
	const plan = { action: "schedule", item: state.group.queue[0]._id, version: state.group.version };
	await bob(path, { ...plan, time: new Date(0).toISOString() }, 400);
	const time = new Date(Date.now() + 3600000).toISOString();
	await bob(path, { ...plan, time });
	const planned = (await alice()).group;
	assert.equal(planned.queue[0].scheduledFor, time);
	assert.equal(planned.history.length, 0);
	await alice(path, { action: "seen", version: plan.version }, 409);
	assert.equal((await alice()).groups[0].unread, true);
	await alice(path, { ...plan, version: planned.version, time: null });
	const cancelled = (await bob()).group;
	assert.equal(cancelled.queue[0].scheduledFor, undefined);
	await alice(path, { ...plan, action: "watch", version: cancelled.version });
	const watched = (await bob()).group;
	assert.equal(watched.queue.length, 0);
	assert.equal(watched.history[0].recordedBy, "socialAlice");
	assert.equal(watched.history[0].title, "A film");
	await bob(path, { action: "delete", version: watched.version }, 403);
	await alice(path, { action: "kick", username: "bobby" });
	await bob("?group=" + id, undefined, 404);
	await alice(path, invite);
	await bob(path, { action: "decline" });
	assert.deepEqual((await bob()).invitations, []);
	await alice(path, { ...add, version: (await alice()).group.version });
	const again = (await alice()).group;
	await alice(path, { action: "remove", item: again.queue[0]._id, version: again.version });
	assert.equal((await alice()).group.history.length, 1);
	await alice(path, { action: "delete", version: (await alice()).group.version });
	assert.equal((await alice()).group, null);
	await bob(link, { action: "remove" });
	assert.deepEqual((await alice()).connections, []);
});
