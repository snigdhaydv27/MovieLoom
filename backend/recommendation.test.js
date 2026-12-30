import test from "node:test";
import assert from "node:assert/strict";
import { assess, rankMovies } from "./services/recommendation.service.js";

const movie = { movieId: 1, genres: [{ id: 28 }], original_language: "en", runtime: 100 };
const member = (taste = {}, vote) => ({
	taste: { likedGenres: [], excludedGenres: [], languages: [], ...taste },
	ballots: new Map([["1", vote]]),
});

test("a shared compromise beats a higher mean with one poorly served member", () => {
	const majority = member({ likedGenres: [28, 12], languages: ["en"] });
	const group = [majority, majority, member({ likedGenres: [12], languages: ["hi"] })];
	const balanced = { movieId: 2, genres: [{ id: 12 }], original_language: "fr" };
	const ranked = rankMovies([movie, balanced], group);
	assert.deepEqual(ranked.map(r => [r.movieId, r.score]), [[2, 70], [1, 50]]);
	assert.equal(ranked[1].signals.favorite, 2);
	assert.equal(ranked[1].signals.otherLanguage, 1);
	assert.deepEqual(rankMovies([balanced, movie], [...group].reverse()), ranked);
});

test("conflicts never become recommendations, even with a strong majority", () => {
	const yes = member({}, "yes");
	for (const veto of [member({ excludedGenres: [28] }), member({ maxRuntimeMinutes: 99 }), member({}, "no")]) {
		const fit = assess(movie, [yes, yes, veto]);
		assert.equal(fit.status, "conflict");
		assert.equal(fit.score, null);
	}
	assert.equal(assess(movie, [member({ maxRuntimeMinutes: 100 })]).signals.within, 1);
});

test("votes replace only the voter's preferences and skip preserves constraints", () => {
	const p = { excludedGenres: [28] };
	assert.equal(assess(movie, [member(p, "yes")]).score, 100);
	assert.equal(assess(movie, [member(p, "skip")]).status, "conflict");
	assert.equal(assess(movie, [member(p, "yes"), member(p)]).status, "conflict");
});

test("no evidence, unknown limits and exact ties are handled explicitly", () => {
	assert.equal(assess(movie, [{}]).status, "neutral");
	assert.equal(assess({ movieId: 1 }, [member({ maxRuntimeMinutes: 130, excludedGenres: [28] })]).signals.unknown, 2);
	assert.equal(assess({ ...movie, runtime: 0 }, [member({ maxRuntimeMinutes: 130 })]).status, "unverified");
	const ranked = rankMovies([{ ...movie, movieId: 5 }, movie], [member({ likedGenres: [28] }), {}]);
	assert.deepEqual(ranked.map(r => [r.movieId, r.score]), [[1, 58], [5, 58]]);
});
