import { Room } from "../models/matchmaking.js";
import { getProfile, options } from "./profile.service.js";
import { winningMovies } from "./room.service.js";

const limit = 50;

// Lean queries return plain objects for ballot maps. Count only the current
// ballot for each nomination, even when someone changed their mind.
export function summarizeRooms(rooms, userId) {
	const votes = { yes: 0, no: 0, skip: 0 };
	const genres = new Map();
	const recent = [];
	let decided = 0, backed = 0, hosted = 0;
	for (const room of rooms) {
		const me = room.participants.find(p => p.user.equals(userId));
		if (room.host.equals(userId)) hosted++;
		const movies = room.movies.map(movie => {
			const choice = me.ballots?.[movie.movieId];
			if (choice) votes[choice]++;
			if (choice === "yes") {
				for (const { name } of movie.genres ?? []) {
					if (name) genres.set(name, (genres.get(name) ?? 0) + 1);
				}
			}
			const yes = room.status === "closed"
				? room.participants.filter(p => p.ballots?.[movie.movieId] === "yes").length : 0;
			return { title: movie.title, choice, counts: { yes } };
		});
		const winners = winningMovies(room.status, movies);
		if (winners.length) decided++;
		if (winners.some(m => m.choice === "yes")) backed++;
		if (recent.length < 5) recent.push({
			code: room.code, status: room.status, members: room.participants.length,
			winners: winners.map(m => m.title),
		});
	}
	return {
		roomCount: rooms.length, hosted, votes, decided, backed, recent,
		genres: [...genres].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5),
	};
}

export async function dashboard(userId) {
	const [rooms, { preferences }] = await Promise.all([
		Room.find({ "participants.user": userId }).sort({ updatedAt: -1 }).limit(limit)
			.select("host code status participants.user participants.ballots movies.movieId movies.title movies.genres.name").lean(),
		getProfile(userId),
	]);
	const favorites = options.genres.filter(([id]) => preferences.likedGenres.includes(id)).map(([, name]) => name);
	return { ...summarizeRooms(rooms, userId), limit, favorites };
}
