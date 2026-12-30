import { TasteProfile } from "../models/tasteProfile.js";
import mongoose from "mongoose";
import { ENV_VARS } from "./envVars.js";

export async function connectDB() {
	await mongoose.connect(ENV_VARS.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
	await TasteProfile.init();
}
