import mongoose from "mongoose";

// Legacy entries can lack eventId and retain the first result's ID and artwork.
const historyEntry = new mongoose.Schema({
	eventId: String,
	title: { type: String, required: true },
	searchType: { type: String, enum: ["movie", "tv", "person"], required: true },
	createdAt: { type: Date, required: true },
	id: Number,
	image: String,
}, { _id: false, id: false });

const userSchema = mongoose.Schema({
	username: {
		type: String,
		required: true,
		unique: true,
	},
	email: {
		type: String,
		required: true,
		unique: true,
	},
	password: {
		type: String,
		required: true,
	},
	image: {
		type: String,
		default: "",
	},
	sessions: { type: [String], select: false, default: [] },
	searchHistory: {
		type: [historyEntry],
		select: false,
		default: [],
	},
});

export const User = mongoose.model("User", userSchema);
