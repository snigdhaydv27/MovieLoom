import { test } from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
import { catalogService, searchCatalog } from "./services/catalog.service.js";

test("concurrent catalog requests share a fetch, expire together and separate categories and media", async t => {
	let time = 0;
	const now = () => time;
	const movies = catalogService("movie", { now });
	const tv = catalogService("tv", { now });
	let calls = 0;
	t.mock.method(axios, "get", async () => ({ status: 200, data: { results: [{ id: ++calls }] } }));
	const popular = () => movies.byCategory("popular");
	const batch = await Promise.all(Array.from({ length: 20 }, popular));
	assert.equal(calls, 1);
	assert.ok(batch.every(items => items[0].id === 1));
	time = 299999;
	assert.deepEqual(await popular(), [{ id: 1 }]);
	await movies.byCategory("top_rated");
	await tv.byCategory("popular");
	assert.equal(calls, 3);
	time++;
	assert.deepEqual(await popular(), [{ id: 4 }]);
});

test("trending picks remain random on cache hits", async t => {
	const movies = catalogService("movie");
	const get = t.mock.method(axios, "get", async () => ({ status: 200, data: { results: [{ id: 1 }, { id: 2 }] } }));
	const random = t.mock.method(Math, "random", () => 0);
	assert.equal((await movies.trending()).id, 1);
	random.mock.mockImplementation(() => 0.9);
	assert.equal((await movies.trending()).id, 2);
	assert.equal(get.mock.callCount(), 1);
});

test("failed, malformed and empty lists are immediately retried", async t => {
	const tv = catalogService("tv");
	let calls = 0;
	t.mock.method(axios, "get", async () => {
		if (++calls === 1) throw new Error("offline");
		if (calls === 2) return { status: 200, data: {} };
		return { status: 200, data: { results: calls === 3 ? [] : [{ id: 9 }] } };
	});
	await assert.rejects(tv.trending(), /offline/);
	await assert.rejects(tv.trending(), /Invalid catalog/);
	assert.equal(await tv.trending(), null);
	assert.equal((await tv.trending()).id, 9);
});

test("search and protected title endpoints never use the public cache", async t => {
	const movies = catalogService("movie");
	const get = t.mock.method(axios, "get", async () => ({ status: 200, data: { results: [{ id: 1 }] } }));
	for (let i = 0; i < 2; i++) {
		await searchCatalog("movie", "same query");
		await movies.details(1);
		await movies.trailers(1);
		await movies.similar(1);
	}
	assert.equal(get.mock.callCount(), 8);
});
