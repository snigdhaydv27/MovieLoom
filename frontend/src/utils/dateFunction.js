export function formatReleaseDate(date) {
	if (!date) return "Release date unavailable";
	return new Date(date).toLocaleDateString("en-US", {
		timeZone: "UTC",
		year: "numeric",
		month: "long",
		day: "numeric",
	});
}
