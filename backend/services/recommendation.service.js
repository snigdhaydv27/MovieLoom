// Each member contributes one score. Only aggregate evidence leaves the server.
export function assess(movie, participants) {
	const genres = new Set(movie.genres?.map(g => g.id).filter(Number.isSafeInteger));
	const signals = { yes: 0, no: 0, favorite: 0, language: 0, within: 0,
		excluded: 0, over: 0, unknown: 0, otherGenre: 0, otherLanguage: 0 };
	const scores = participants.map(person => {
		const vote = person.ballots?.get(String(movie.movieId));
		if (vote === "yes" || vote === "no") {
			signals[vote]++;
			return vote === "yes" ? 100 : 0;
		}
		const p = person.taste;
		let score = 50;
		if (!p) return score;
		if (p.excludedGenres.length && !genres.size) signals.unknown++;
		if (p.excludedGenres.some(id => genres.has(id))) signals.excluded++;
		if (p.maxRuntimeMinutes) {
			if (!(movie.runtime > 0)) signals.unknown++;
			else if (movie.runtime > p.maxRuntimeMinutes) signals.over++;
			else signals.within++;
		}
		if (p.likedGenres.length && genres.size) {
			const favorite = p.likedGenres.some(id => genres.has(id));
			signals[favorite ? "favorite" : "otherGenre"]++;
			score += favorite ? 30 : -15;
		}
		if (p.languages.length && movie.original_language) {
			const preferred = p.languages.includes(movie.original_language);
			signals[preferred ? "language" : "otherLanguage"]++;
			score += preferred ? 20 : -10;
		}
		return score;
	});
	const blocked = signals.excluded + signals.over + signals.no > 0;
	const supported = signals.favorite + signals.language + signals.yes + signals.within > 0;
	const status = blocked ? "conflict" : signals.unknown ? "unverified" : supported ? "match" : "neutral";
	const mean = scores.reduce((sum, n) => sum + n, 0) / (scores.length || 1);
	const minimum = scores.length ? Math.min(...scores) : 0;
	const score = status === "match" ? Math.round((mean + minimum) / 2) : null;
	return { status, score, signals };
}

export function rankMovies(movies, participants) {
	return movies.map(movie => ({ movieId: movie.movieId, ...assess(movie, participants) }))
		.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.movieId - b.movieId);
}
