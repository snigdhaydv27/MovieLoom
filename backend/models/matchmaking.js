import { Schema, model } from "mongoose";

const ref = name => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const positiveId = () => ({ type: Number, min: 1, validate: Number.isSafeInteger, required: true });
const preferences = new Schema({
	likedGenres: [positiveId()],
	excludedGenres: [positiveId()],
	languages: [{ type: String, lowercase: true, match: /^[a-z]{2}$/ }],
	maxRuntimeMinutes: { ...positiveId(), required: false },
}, { _id: false });

preferences.path("excludedGenres").validate(function (ids) {
	return !ids.some(id => this.likedGenres.includes(id));
}, "A genre cannot be both liked and excluded");

const profile = new Schema({
	user: ref("User"),
	preferences: { type: preferences, required: true },
}, { timestamps: true });
profile.index({ user: 1 }, { unique: true });

const room = new Schema({
	host: ref("User"),
	code: { type: String, required: true, uppercase: true, trim: true, match: /^[A-Z0-9]{6}$/ },
	status: { type: String, enum: ["open", "voting", "closed"], default: "open", required: true },
	candidateMovieIds: { type: [positiveId()], validate: ids => new Set(ids).size === ids.length },
}, { timestamps: true, optimisticConcurrency: true });
room.index({ code: 1 }, { unique: true });
room.index({ host: 1, status: 1 });

const member = new Schema({
	room: ref("Room"),
	user: ref("User"),
	// Per-room choices must never mutate the user's long-term preferences.
	preferences,
}, { timestamps: true });
member.index({ room: 1, user: 1 }, { unique: true });
member.index({ user: 1, room: 1 });

const vote = new Schema({
	room: ref("Room"),
	user: ref("User"),
	movieId: positiveId(),
	choice: { type: String, required: true, enum: ["yes", "no", "skip"] },
}, { timestamps: true });
vote.index({ room: 1, movieId: 1, user: 1 }, { unique: true });

export const TasteProfile = model("TasteProfile", profile);
export const Room = model("Room", room);
export const RoomMember = model("RoomMember", member);
export const Vote = model("Vote", vote);
