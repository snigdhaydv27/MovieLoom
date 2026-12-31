import { Friendship, WatchGroup } from "../models/social.js";
import { User } from "../models/user.models.js";
import { catalogService } from "./catalog.service.js";

const catalog = catalogService("movie");
const person = user => ({ user: user._id, username: user.username });
const includes = (people, id) => people.some(p => p.user.equals(id));
const pair = (a, b) => [String(a), String(b)].sort().join(":");
const publicMovie = ({ id, title, poster_path }) => ({ movieId: id, title, poster: poster_path });

export class SocialError extends Error {
	constructor(status, message) {
		super(message);
		this.status = status;
	}
}

export function check(condition, message, status = 400) {
	if (!condition) throw new SocialError(status, message);
}

export function validId(value) {
	check(typeof value === "string" && /^[a-f0-9]{24}$/.test(value), "Invalid identifier.");
	return value;
}

export function label(value, max) {
	check(typeof value === "string" && value.trim() && value.trim().length <= max && !/[\x00-\x1f]/.test(value),
		"Enter a valid name.");
	return value.trim();
}

export async function requestFriend(user, username) {
	const target = await User.findOne({ username: label(username, 40) }).select("username").lean();
	check(target && !target._id.equals(user._id), "Check your friend’s exact username.", 404);
	await Friendship.create({ from: person(user), to: person(target), pair: pair(user._id, target._id) });
}

export async function respondFriend(user, id, action) {
	const query = { _id: validId(id), "to.user": user._id, accepted: false };
	if (action === "accept") {
		const result = await Friendship.updateOne(query, { $set: { accepted: true } });
		check(result.matchedCount, "Request unavailable.", 404);
	} else {
		check(action === "remove", "Unknown action.");
		const result = await Friendship.deleteOne({
			_id: id, $or: [{ "from.user": user._id }, { "to.user": user._id }],
		});
		check(result.deletedCount, "Connection unavailable.", 404);
	}
}

export async function overview(user, selected) {
	const me = user._id;
	if (selected !== undefined) validId(selected);
	// Fetch the full queue and history for only the selected group.
	const [connections, groups, invitations] = await Promise.all([
		Friendship.find({ $or: [{ "from.user": me }, { "to.user": me }] }).sort({ updatedAt: -1 }).lean(),
		WatchGroup.find({ "members.user": me }).select("name seenBy activity").slice("activity", 1)
			.sort({ updatedAt: -1 }).lean(),
		WatchGroup.find({ "invites.user": me }).select("name members").slice("members", 1).lean(),
	]);
	const id = selected ?? groups[0]?._id;
	const group = id && await WatchGroup.findOne({ _id: id, "members.user": me }).lean();
	if (selected) check(group, "Group unavailable.", 404);
	return {
		connections: connections.map(link => {
			const sent = link.from.user.equals(me);
			return { id: link._id, username: (sent ? link.to : link.from).username,
				state: link.accepted ? "friend" : sent ? "sent" : "received" };
		}),
		invitations: invitations.map(g => ({ id: g._id, name: g.name, from: g.members[0].username })),
		groups: groups.map(g => ({ id: g._id, name: g.name, unread: !g.seenBy.some(id => id.equals(me)),
			latest: g.activity[0]?.message })),
		group: group ? {
			id: group._id, name: group.name, owner: group.owner.equals(me), version: group.__v,
			members: group.members.map(m => m.username),
			invites: group.owner.equals(me) ? group.invites.map(m => m.username) : [],
			queue: group.queue, history: group.history, activity: group.activity,
		} : null,
	};
}

export async function createGroup(user, name) {
	const group = await WatchGroup.create({
		name: label(name, 50), owner: user._id, members: [person(user)], seenBy: [user._id],
	});
	return group._id;
}

async function addMovie(group, movieId, user) {
	check(Number.isSafeInteger(movieId) && movieId > 0 && movieId <= 9999999999, "Invalid movie.");
	check(group.queue.length < 50, "This watchlist is full. Remove a movie first.", 409);
	check(!group.queue.some(m => m.movieId === movieId), "Already on the watchlist.", 409);
	const movie = await catalog.details(movieId).catch(() => null);
	check(movie?.id === movieId && movie.title && !movie.adult, "Movie unavailable.", 502);
	group.queue.unshift({ ...publicMovie(movie), addedBy: user.username });
	return "added " + movie.title;
}

function editMovie(group, user, body) {
	const item = group.queue.id(validId(body.item));
	check(item, "This movie is no longer on the list.", 409);
	if (body.action === "schedule") {
		if (body.time === null) {
			item.scheduledFor = undefined;
			return "cancelled the screening of " + item.title;
		}
		const date = new Date(body.time);
		check(typeof body.time === "string" && date > new Date() && date.toISOString() === body.time,
			"Choose a future date and time.");
		item.scheduledFor = date;
		return "scheduled " + item.title;
	}
	if (body.action === "watch") {
		group.history.unshift({ ...item.toObject(), watchedAt: new Date(), recordedBy: user.username });
		group.history = group.history.slice(0, 100);
	} else {
		check(body.action === "remove", "Unknown action.");
	}
	item.deleteOne();
	return body.action === "watch" ? "marked " + item.title + " watched" : "removed " + item.title;
}

export async function changeGroup(user, id, body) {
	const me = user._id;
	const { action, username } = body;
	const responding = action === "join" || action === "decline";
	const group = await WatchGroup.findOne({
		_id: validId(id), [responding ? "invites.user" : "members.user"]: me,
	});
	check(group, "Group or invitation unavailable.", 404);
	const owner = group.owner.equals(me);
	let message;
	if (responding) {
		group.invites = group.invites.filter(p => !p.user.equals(me));
		if (action === "join") group.members.push(person(user));
		message = action === "join" ? "joined the group" : "declined the invitation";
	} else if (action === "seen") {
		// Do not mark events that arrived since this screen was loaded.
		check(group.__v === body.version, "New activity. Refresh first.", 409);
		const result = await WatchGroup.updateOne({ _id: group._id, __v: body.version, "members.user": me },
			{ $addToSet: { seenBy: me } }, { timestamps: false });
		check(result.matchedCount, "New activity. Refresh first.", 409);
		return;
	} else if (action === "leave") {
		check(!owner, "The owner cannot leave. Delete the group instead.");
		group.members = group.members.filter(p => !p.user.equals(me));
		message = "left the group";
	} else if (action === "invite" || action === "revoke" || action === "kick" || action === "delete") {
		check(owner, "Only the group owner can manage members.", 403);
		if (action === "delete") {
			check(group.__v === body.version, "Group changed. Refresh first.", 409);
			const result = await WatchGroup.deleteOne({ _id: group._id, owner: me, __v: body.version });
			check(result.deletedCount, "Group changed. Refresh first.", 409);
			return;
		}
		const name = label(username, 40);
		if (action === "invite") {
			const target = await User.findOne({ username: name }).select("username").lean();
			check(target && await Friendship.exists({ pair: pair(me, target._id), accepted: true }),
				"Invite an accepted friend.", 403);
			check(group.members.length + group.invites.length < 20, "Group is full.", 409);
			check(!includes(group.members, target._id) && !includes(group.invites, target._id),
				"Already a member or invited.", 409);
			group.invites.push(person(target));
			message = "sent a group invitation";
		} else {
			const field = action === "kick" ? "members" : "invites";
			const target = group[field].find(p => p.username === name && !p.user.equals(me));
			check(target, "Member or invitation unavailable.", 404);
			group[field] = group[field].filter(p => !p.user.equals(target.user));
			message = action === "kick" ? "removed " + name : "withdrew an invitation";
		}
	} else {
		check(group.__v === body.version, "Watchlist changed. Refresh first.", 409);
		message = action === "add" ? await addMovie(group, body.movieId, user) : editMovie(group, user, body);
	}
	group.seenBy = [me];
	group.activity.unshift({ message: user.username + " " + message, at: new Date() });
	group.activity = group.activity.slice(0, 20);
	await group.save();
}
