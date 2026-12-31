import { Schema, model } from "mongoose";

const member = new Schema({
	user: { type: Schema.Types.ObjectId, required: true },
	username: { type: String, required: true },
}, { _id: false });

const friendship = new Schema({
	pair: { type: String, unique: true, required: true },
	from: member, to: member, accepted: { type: Boolean, default: false },
}, { timestamps: true });
friendship.index({ "from.user": 1, updatedAt: -1 });
friendship.index({ "to.user": 1, updatedAt: -1 });

const movie = new Schema({
	movieId: Number, title: String, poster: String, addedBy: String,
	scheduledFor: Date, watchedAt: Date, recordedBy: String,
});

const group = new Schema({
	name: { type: String, required: true, maxlength: 50 },
	owner: { type: Schema.Types.ObjectId, required: true },
	members: [member], invites: [member],
	queue: [movie], history: [movie],
	activity: [{ message: String, at: Date }],
	seenBy: [Schema.Types.ObjectId],
}, { timestamps: true, optimisticConcurrency: true });
group.index({ "members.user": 1, updatedAt: -1 });
group.index({ "invites.user": 1, updatedAt: -1 });

export const Friendship = model("Friendship", friendship);
export const WatchGroup = model("WatchGroup", group);
