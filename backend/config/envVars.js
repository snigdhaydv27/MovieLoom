import dotenv from "dotenv";

dotenv.config();

export const ENV_VARS = {
	MONGO_URI: process.env.MONGO_URI,
	PORT: process.env.PORT || 5000,
	JWT_SECRET: process.env.JWT_SECRET,
	NODE_ENV: process.argv.includes("--production") ? "production" : process.env.NODE_ENV || "production",
	FRONTEND_URL: process.env.FRONTEND_URL,
	TRUST_PROXY_HOPS: Number(process.env.TRUST_PROXY_HOPS || 0),
	TMDB_API_KEY: process.env.TMDB_API_KEY,
};
export function validateConfig() {
	for (const name of ["JWT_SECRET", "MONGO_URI", "TMDB_API_KEY"]) {
		if (!ENV_VARS[name]?.trim()) throw new Error("Missing " + name);
	}
	if (ENV_VARS.JWT_SECRET.trim().length < 32) throw new Error("JWT_SECRET must contain at least 32 characters");
	const hops = ENV_VARS.TRUST_PROXY_HOPS;
	if (!Number.isSafeInteger(hops) || hops < 0) throw new Error("Invalid TRUST_PROXY_HOPS");
}
