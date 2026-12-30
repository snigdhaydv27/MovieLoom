import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import jwt from "jsonwebtoken";
import axios from "axios";
import { createApp } from "./app.js";
import { ENV_VARS } from "./config/envVars.js";
import { User } from "./models/user.models.js";
import { cookieName } from "./utils/generateToken.js";

let server, base;
const credentials = { email: "Test@example.org", username: "Tester", password: "example test pass" };
const id = "123456789012345678901234";

before(async () => {
	Object.assign(ENV_VARS, { NODE_ENV: "production", JWT_SECRET: "temporary-test-secret".repeat(2),
		FRONTEND_URL: "https://app.example.org", TRUST_PROXY_HOPS: 0, TMDB_API_KEY: "test" });
	server = createApp().listen(0, "127.0.0.1");
	await once(server, "listening");
	base = "http://127.0.0.1:" + server.address().port + "/api/v1/";
});
after(() => server.close());

function post(path, body, headers = {}) {
	return fetch(base + path, { method: "POST", body: JSON.stringify(body),
		headers: { "Content-Type": "application/json", "X-MovieLoom": "1", ...headers } });
}

test("expired, missing and malformed sessions return 401", async () => {
	const expired = jwt.sign({ userId: id }, ENV_VARS.JWT_SECRET, { expiresIn: -1 });
	for (const token of ["", "bad", expired]) {
		const res = await fetch(base + "auth/authCheck", { headers: { Cookie: cookieName + "=" + token } });
		assert.equal(res.status, 401);
	}
});

test("origin, write header, input types and catalog parameters are checked", async () => {
	assert.equal((await post("auth/login", {}, { Origin: "https://other.example.org" })).status, 403);
	assert.equal((await post("auth/login", {}, { "X-MovieLoom": "" })).status, 403);
	assert.equal((await post("auth/signup", { ...credentials, username: {} })).status, 400);
	assert.equal((await post("auth/signup", { ...credentials, password: "short" })).status, 400);
	assert.equal((await fetch(base + "movie/invalid")).status, 400);
	assert.equal((await fetch(base + "tv/abc/details")).status, 400);
	assert.equal((await fetch(base + "history/trending")).status, 404);
});

test("failed and duplicate saves never issue cookies", async t => {
	t.mock.method(User, "exists", () => ({ collation: async () => null }));
	for (const [code, status] of [[11000, 409], [1, 500]]) {
		const create = t.mock.method(User, "create", async () => { throw { code }; });
		const res = await post("auth/signup", credentials);
		assert.equal(res.status, status);
		assert.equal(res.headers.get("set-cookie"), null);
		create.mock.restore();
	}
});

test("signup, auth, search, deletion and revocation through HTTP", async t => {
	let user, history = [];
	t.mock.method(User, "exists", () => ({ collation: async () => null }));
	t.mock.method(User, "create", async data => user = { ...data, _id: id });
	t.mock.method(User, "findOne", filter => ({
		select: async () => user.sessions.includes(filter.sessions) && filter._id === id ? user : null,
	}));
	t.mock.method(User, "updateOne", async (filter, update) => {
		assert.equal(filter._id, id);
		if (update.$pull?.sessions) user.sessions = user.sessions.filter(s => s !== update.$pull.sessions);
		if (update.$push?.searchHistory) history.push(...update.$push.searchHistory.$each);
		if (update.$pull?.searchHistory) history = history.filter(e => e.eventId !== update.$pull.searchHistory.eventId);
		return { modifiedCount: 1 };
	});
	const res = await post("auth/signup", credentials, { Origin: ENV_VARS.FRONTEND_URL });
	assert.equal(res.status, 201);
	assert.equal(res.headers.get("access-control-allow-origin"), ENV_VARS.FRONTEND_URL);
	const cookie = res.headers.get("set-cookie");
	assert.match(cookie, /HttpOnly/);
	const headers = { Cookie: cookie.split(";")[0] };
	const check = () => fetch(base + "auth/authCheck", { headers });
	const { user: profile } = await (await check()).json();
	assert.equal(profile.email, "test@example.org");
	assert.deepEqual(Object.keys(profile).sort(), ["_id", "email", "image", "username"]);
	const query = "Fast & Furious / #1";
	t.mock.method(axios, "get", async (_, options) => {
		assert.equal(options.params.query, query);
		return { status: 200, data: { results: [{ id: 99 }] } };
	});
	for (const type of ["tv", "movie"]) assert.equal((await post("search/" + type, { query }, headers)).status, 200);
	assert.equal(history[0].title, query);
	const deletion = await fetch(base + "search/history/" + history[0].eventId, {
		method: "DELETE", headers: { ...headers, "X-MovieLoom": "1" },
	});
	assert.equal(deletion.status, 200);
	assert.equal(history.length, 1);
	assert.equal(history[0].searchType, "movie");
	assert.equal((await post("auth/logout", {}, headers)).status, 200);
	assert.equal((await check()).status, 401);
});

test("login accepts existing passwords and returns consistent credential errors", async t => {
	const { default: bcrypt } = await import("bcryptjs");
	const user = { _id: id, email: credentials.email, password: await bcrypt.hash("legacy", 4) };
	t.mock.method(User, "findOne", ({ email }) => email === user.email ? user : null);
	t.mock.method(User, "updateOne", async () => ({ matchedCount: 1 }));
	const success = await post("auth/login", { email: user.email, password: "legacy" });
	assert.equal(success.status, 200);
	assert.ok(success.headers.get("set-cookie"));
	const wrong = await post("auth/login", credentials);
	assert.equal(wrong.status, 401);
	User.findOne.mock.restore();
	t.mock.method(User, "findOne", () => ({
		then: resolve => resolve(null), collation: async () => null,
	}));
	const unknown = await post("auth/login", { ...credentials, email: "unknown@example.org" });
	assert.equal(unknown.status, 401);
	assert.deepEqual(await wrong.json(), await unknown.json());
});

test("login is rate limited", async () => {
	let res;
	for (let i = 0; i < 16; i++) res = await post("auth/login", {});
	assert.equal(res.status, 429);
});

test("movie and TV routes retain their public and protected response contracts", async t => {
	const title = { id: 7 };
	const token = jwt.sign({ userId: id, jti: "test" }, ENV_VARS.JWT_SECRET);
	const headers = { Cookie: cookieName + "=" + token };
	t.mock.method(User, "findOne", () => ({ select: async () => ({ _id: id }) }));
	let requested;
	t.mock.method(axios, "get", async (url, options) => {
		requested = url;
		assert.equal(options.params.language, "en-US");
		if (url.endsWith("/8")) throw { response: { status: 404 } };
		return { status: 200, data: url.endsWith("/7") ? title : { results: [title] } };
	});
	for (const type of ["movie", "tv"]) {
		const root = base + type + "/";
		const category = type === "movie" ? "upcoming" : "airing_today";
		for (const [route, path, expected] of [
			["trending", "trending/" + type + "/day", { content: title }],
			[category, type + "/" + category, { content: [title] }],
			["7/details", type + "/7", { content: title }],
			["7/trailers", type + "/7/videos", { trailers: [title] }],
			["7/similar", type + "/7/similar", { similar: [title] }],
		]) {
			const protectedRoute = route.startsWith("7/");
			if (protectedRoute) assert.equal((await fetch(root + route)).status, 401);
			const response = await fetch(root + route, protectedRoute ? { headers } : {});
			assert.deepEqual(await response.json(), { success: true, ...expected });
			assert.equal(requested, "https://api.themoviedb.org/3/" + path);
		}
		assert.equal((await fetch(root + "8/details", { headers })).status, 404);
	}
});

test("warm catalog requests reuse TMDB data while retaining browser privacy headers and route checks", async t => {
	const get = t.mock.method(axios, "get", async () => ({
		status: 200, data: { results: [{ id: 11, title: "Popular" }] },
	}));
	for (let i = 0; i < 2; i++) {
		const res = await fetch(base + "movie/popular");
		assert.equal(res.status, 200);
		assert.equal(res.headers.get("cache-control"), "no-store");
		assert.deepEqual(await res.json(), { success: true, content: [{ id: 11, title: "Popular" }] });
	}
	assert.equal((await fetch(base + "movie/popular", { headers: { Origin: "https://other.example.org" } })).status, 403);
	assert.equal((await fetch(base + "movie/11/details")).status, 401);
	assert.equal(get.mock.callCount(), 1);
});

test("preflight permits the configured web origin and refuses others", async () => {
	const request = origin => fetch(base + "auth/login", { method: "OPTIONS", headers: {
		Origin: origin, "Access-Control-Request-Method": "POST",
		"Access-Control-Request-Headers": "content-type,x-movieloom",
	} });
	const allowed = await request(ENV_VARS.FRONTEND_URL);
	assert.equal(allowed.status, 204);
	assert.equal(allowed.headers.get("access-control-allow-origin"), ENV_VARS.FRONTEND_URL);
	assert.equal(allowed.headers.get("access-control-allow-credentials"), "true");
	assert.match(allowed.headers.get("access-control-allow-headers"), /x-movieloom/i);
	const denied = await request("https://other.example.org");
	assert.equal(denied.status, 403);
	assert.equal(denied.headers.get("access-control-allow-origin"), null);
});
