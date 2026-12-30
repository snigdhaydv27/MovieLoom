import { Schema, model } from "mongoose";

const positiveId = () => ({ type: Number, min: 1, validate: Number.isSafeInteger, required: true });
export const preferences = new Schema({
	likedGenres: [positiveId()],
	excludedGenres: [positiveId()],
	languages: [{ type: String, lowercase: true, match: /^[a-z]{2}$/ }],
	maxRuntimeMinutes: { type: Number, min: 1, max: 1440, validate: value => value === null || Number.isSafeInteger(value) },
}, { _id: false });

preferences.path("excludedGenres").validate(function (ids) {
	return !ids.some(id => this.likedGenres.includes(id));
}, "A genre cannot be both liked and excluded");

const profile = new Schema({
	user: { type: Schema.Types.ObjectId, ref: "User", required: true },
	preferences: { type: preferences, required: true },
}, { timestamps: true });
profile.index({ user: 1 }, { unique: true });

export const TasteProfile = model("TasteProfile", profile);
