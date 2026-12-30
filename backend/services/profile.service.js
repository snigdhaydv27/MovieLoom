import { TasteProfile } from "../models/tasteProfile.js";

export const options = {
	genres: [
		[28, "Action"], [12, "Adventure"], [16, "Animation"], [35, "Comedy"],
		[80, "Crime"], [99, "Documentary"], [18, "Drama"], [10751, "Family"],
		[14, "Fantasy"], [36, "History"], [27, "Horror"], [10402, "Music"],
		[9648, "Mystery"], [10749, "Romance"], [878, "Science fiction"],
		[10770, "TV movie"], [53, "Thriller"], [10752, "War"], [37, "Western"],
	],
	languages: [
		["en", "English"], ["hi", "Hindi"], ["ta", "Tamil"], ["te", "Telugu"],
		["ml", "Malayalam"], ["kn", "Kannada"], ["bn", "Bengali"], ["mr", "Marathi"],
		["pa", "Punjabi"], ["gu", "Gujarati"], ["ur", "Urdu"], ["ko", "Korean"],
		["ja", "Japanese"], ["zh", "Chinese"], ["es", "Spanish"], ["fr", "French"],
		["de", "German"], ["it", "Italian"], ["pt", "Portuguese"], ["ar", "Arabic"],
		["ru", "Russian"], ["tr", "Turkish"], ["th", "Thai"], ["id", "Indonesian"],
	],
};

function validList(values, choices) {
	return Array.isArray(values) && values.length <= choices.length &&
		new Set(values).size === values.length &&
		values.every(value => choices.some(([id]) => id === value));
}

export function validPreferences(input) {
	if (!input || Object.keys(input).length !== 4) return false;
	const { likedGenres, excludedGenres, languages, maxRuntimeMinutes } = input;
	return validList(likedGenres, options.genres) && validList(excludedGenres, options.genres) &&
		!likedGenres.some(id => excludedGenres.includes(id)) && validList(languages, options.languages) &&
		(maxRuntimeMinutes === null || (Number.isInteger(maxRuntimeMinutes) &&
			maxRuntimeMinutes >= 1 && maxRuntimeMinutes <= 1440));
}

function view(profile) {
	const prefs = profile?.preferences;
	return {
		version: profile?.__v ?? 0,
		preferences: {
			likedGenres: prefs?.likedGenres ?? [],
			excludedGenres: prefs?.excludedGenres ?? [],
			languages: prefs?.languages ?? [],
			maxRuntimeMinutes: prefs?.maxRuntimeMinutes ?? null,
		},
	};
}

export async function getProfile(user) {
	return view(await TasteProfile.findOne({ user }).lean());
}

export async function saveProfile(user, preferences, version) {
	// A simultaneous first save can race on the unique user index.
	try {
		const profile = await TasteProfile.findOneAndUpdate(
			{ user, __v: version },
			{ $set: { preferences }, $inc: { __v: 1 } },
			{ upsert: version === 0, returnDocument: "after", runValidators: true }
		);
		return profile ? view(profile) : null;
	} catch (error) {
		if (error.code === 11000 && error.keyPattern?.user) return null;
		throw error;
	}
}
