export function preferenceNotes(movie, profile) {
	if (!profile?.preferences) return [];
	const { likedGenres, excludedGenres, languages, maxRuntimeMinutes } = profile.preferences;
	const notes = [];
	for (const genre of movie.genres ?? []) {
		if (excludedGenres.includes(genre.id)) notes.push("You avoid " + genre.name);
		else if (likedGenres.includes(genre.id)) notes.push("Favorite genre · " + genre.name);
	}
	if (languages.includes(movie.original_language)) notes.push("Preferred language");
	if (maxRuntimeMinutes && movie.runtime > 0) {
		const difference = movie.runtime - maxRuntimeMinutes;
		notes.push(difference > 0 ? difference + " min over your limit" : "Within your time limit");
	}
	return notes;
}
