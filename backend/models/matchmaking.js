import { Schema, model } from "mongoose";
import { preferences } from "./tasteProfile.js";
export { TasteProfile } from "./tasteProfile.js";

const ref = name => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const positiveId = () => ({ type: Number, min: 1, validate: Number.isSafeInteger, required: true });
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

export const Room = model("Room", room);
export const RoomMember = model("RoomMember", member);
export const Vote = model("Vote", vote);
