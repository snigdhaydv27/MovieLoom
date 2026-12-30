import mongoose from "mongoose";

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
		type: Array,
		select: false,
		default: [],
	},
});

export const User = mongoose.model("User", userSchema);
