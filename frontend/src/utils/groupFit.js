const labels = {
	no: "No votes", excluded: "genre exclusions", over: "runtime limits exceeded",
	unknown: "limits we couldn’t verify", yes: "Yes votes", favorite: "favorite genre matches",
	language: "preferred language matches", within: "runtime limits met",
	otherGenre: "outside favorite genres", otherLanguage: "outside preferred languages",
};

export function explainFit(item) {
	const reasons = Object.entries(labels).filter(([key]) => item.signals[key])
		.map(([key, label]) => label + " (" + item.signals[key] + ")");
	return reasons.join(" · ") || "No votes or matching preferences yet";
}
