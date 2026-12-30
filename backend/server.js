import { ENV_VARS, validateConfig } from "./config/envVars.js";
import { connectDB } from "./config/db.js";
import { createApp } from "./app.js";

validateConfig();
const app = createApp();
try {
	await connectDB();
	app.listen(ENV_VARS.PORT, () => console.log("Listening on port", ENV_VARS.PORT));
} catch {
	console.error("Database connection failed");
	process.exit(1);
}
