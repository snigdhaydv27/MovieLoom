import { useEffect, useState } from "react";
import { Check, Clapperboard, Plus, Minus, RotateCcw } from "lucide-react";
import Navbar from "../components/navbar";
import api from "../utils/axios";
import useAuthStore from "../stores/authUser";

const endpoint = "/api/v1/profile";
const blank = { likedGenres: [], excludedGenres: [], languages: [], maxRuntimeMinutes: null };
const labels = { likedGenres: "Favorites", excludedGenres: "Avoid", languages: "Languages" };

function ProfilePage() {
	const user = useAuthStore(state => state.user);
	const [profile, setProfile] = useState(null);
	const [draft, setDraft] = useState(blank);
	const [status, setStatus] = useState("loading");
	const [attempt, setAttempt] = useState(0);

	useEffect(() => {
		const controller = new AbortController();
		api.get(endpoint, { signal: controller.signal }).then(({ data }) => {
			if (controller.signal.aborted) return;
			setProfile(data);
			setDraft(data.preferences);
			setStatus("ready");
		}).catch(() => {
			if (!controller.signal.aborted) setStatus("failed");
		});
		return () => controller.abort();
	}, [attempt]);

	function reload() {
		setStatus("loading");
		setAttempt(n => n + 1);
	}

	function edit(next) {
		setDraft(next);
		if (status !== "conflict") setStatus("ready");
	}

	function toggle(field, id) {
		const values = draft[field];
		const next = { ...draft, [field]: values.includes(id) ? values.filter(x => x !== id) : [...values, id] };
		if (field !== "languages") {
			const other = field === "likedGenres" ? "excludedGenres" : "likedGenres";
			next[other] = draft[other].filter(x => x !== id);
		}
		edit(next);
	}

	async function save(event) {
		event.preventDefault();
		setStatus("saving");
		try {
			const { data } = await api.put(endpoint, { version: profile.version, preferences: draft });
			setProfile({ ...profile, ...data });
			setDraft(data.preferences);
			setStatus("saved");
		} catch (error) {
			setStatus(error.response?.status === 409 ? "conflict" : "error");
		}
	}

	const dirty = profile && JSON.stringify(profile.preferences) !== JSON.stringify(draft);
	const busy = status === "saving";
	function choices(field, title) {
		const items = field === "languages" ? profile.options.languages : profile.options.genres;
		return (
			<fieldset className="mb-8">
				<legend className="text-lg font-semibold mb-3">{title}</legend>
				<div className="flex flex-wrap gap-2">
					{items.map(([id, name]) => {
						const selected = draft[field].includes(id);
						const Icon = !selected ? Plus : field === "excludedGenres" ? Minus : Check;
						const color = field === "excludedGenres"
							? "border-rose-400 bg-rose-950 text-rose-100"
							: "border-violet-400 bg-violet-900 text-white";
						return <button key={id} type="button" aria-pressed={selected}
							onClick={() => toggle(field, id)}
							className={"inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm transition-colors focus-visible:outline-offset-4 " +
								(selected ? color : "border-zinc-700 text-zinc-300 hover:border-zinc-400")}>
							<Icon size={14} aria-hidden="true" />{name}
						</button>;
					})}
				</div>
			</fieldset>
		);
	}

	return <div className="min-h-screen bg-zinc-950 text-white">
		<Navbar />
		<main className="max-w-6xl mx-auto px-5 py-10 sm:py-14">
			<h1 className="text-4xl sm:text-5xl font-bold tracking-tight">Your taste profile</h1>
			<p className="mt-3 mb-9 text-zinc-400">Choose your movie preferences. Leave any section empty to keep your options open.</p>
			{status === "loading" ? <p role="status">Loading preferences…</p> :
				status === "failed" ? <div role="alert">Couldn’t load your profile. <button className="underline" onClick={reload}>Try again</button></div> :
				<form onSubmit={save} className="grid gap-8 lg:grid-cols-[1fr_340px] lg:gap-14">
					<fieldset disabled={busy} className="min-w-0">
						{choices("likedGenres", "Favorite genres")}
						{choices("excludedGenres", "Genres to avoid")}
						{choices("languages", "Preferred original languages")}
						<label htmlFor="runtime" className="block text-lg font-semibold mb-3">Maximum runtime</label>
						<div className="flex items-center gap-3">
							<input id="runtime" type="number" min="1" max="1440" step="1" placeholder="Any"
								className="bg-zinc-900 border border-zinc-600 px-4 py-2 rounded-lg w-28"
								value={draft.maxRuntimeMinutes ?? ""}
								onChange={e => edit({ ...draft, maxRuntimeMinutes: e.target.value === "" ? null : Number(e.target.value) })} />
							<span className="text-zinc-300">minutes</span>
						</div>
					</fieldset>
					<aside className="lg:sticky lg:top-6 self-start rounded-2xl border border-violet-400/30 bg-gradient-to-b from-violet-950 to-zinc-900 p-6">
						<div className="flex items-center gap-3 border-b border-dashed border-violet-300/30 pb-5">
							<Clapperboard className="text-violet-300 shrink-0" />
							<h2 className="text-xl font-semibold break-all">{user.username}’s picks</h2>
						</div>
						<dl className="space-y-5 my-6">
							{Object.entries(labels).map(([field, label]) => {
								const options = field === "languages" ? profile.options.languages : profile.options.genres;
								const names = options.filter(([id]) => draft[field].includes(id)).map(([, name]) => name);
								return <div key={field}><dt className="text-sm text-violet-300">{label}</dt>
									<dd>{names.join(", ") || (field === "excludedGenres" ? "None" : "Any")}</dd></div>;
							})}
							<div><dt className="text-sm text-violet-300">Runtime</dt>
								<dd>{draft.maxRuntimeMinutes === null ? "Any length" : "Up to " + draft.maxRuntimeMinutes + " minutes"}</dd></div>
						</dl>
						<div role="status" className="text-sm text-violet-100 mb-3">
							{status === "saved" ? "Preferences saved" : status === "error" ? "Save failed. Try again." :
								status === "conflict" ? <>Another tab changed your profile. <button type="button" className="underline" onClick={reload}>Discard edits and reload</button></> :
								dirty ? "Unsaved changes" : ""}
						</div>
						<button type="submit" disabled={!dirty || busy || status === "conflict"}
							className="bg-violet-600 hover:bg-violet-500 disabled:opacity-50 font-semibold rounded-lg w-full py-3">
							{busy ? "Saving…" : "Save preferences"}
						</button>
						<div className="flex justify-between mt-4 text-sm text-zinc-300">
							<button type="button" disabled={busy || !dirty} className="disabled:opacity-40 flex items-center gap-1" onClick={() => edit(profile.preferences)}>
								<RotateCcw size={14} />Undo edits</button>
							<button type="button" disabled={busy} onClick={() => edit(blank)}>Clear all</button>
						</div>
					</aside>
				</form>}
		</main>
	</div>;
}

export default ProfilePage;
