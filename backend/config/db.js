import { TasteProfile } from "../models/tasteProfile.js";
import { Room } from "../models/matchmaking.js";
import { Friendship, WatchGroup } from "../models/social.js";
import mongoose from "mongoose";
import { ENV_VARS } from "./envVars.js";

export async function connectDB() {
	await mongoose.connect(ENV_VARS.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
	await Promise.all([TasteProfile.init(), Room.init(), Friendship.init(), WatchGroup.init()]);
}
