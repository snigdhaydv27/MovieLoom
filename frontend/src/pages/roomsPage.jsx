import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, Copy, Film, Plus, Search, Users } from "lucide-react";
import toast from "react-hot-toast";
import Navbar from "../components/navbar";
import { useRoom, root, report } from "../hooks/useRoom";
import api from "../utils/axios";
import { SMALL_IMG_BASE_URL } from "../utils/constants";
import { explainFit } from "../utils/groupFit";
import { preferenceNotes } from "../utils/taste";

const primary = "rounded-lg px-5 py-3 bg-violet-600 hover:bg-violet-500 font-semibold disabled:opacity-50";
const panel = "bg-zinc-900 border border-zinc-800 rounded-2xl p-5";
const input = "rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-3 min-w-0 flex-1";
const label = "text-xs uppercase tracking-[0.2em] text-violet-300 font-semibold";

function Lobby() {
	const navigate = useNavigate();
	const [query] = useSearchParams();
	const [code, setCode] = useState(query.get("invite")?.toUpperCase() || "");
	const [rooms, setRooms] = useState([]);
	const [busy, setBusy] = useState(false);
	useEffect(() => {
		const controller = new AbortController();
		api.get(root, { signal: controller.signal }).then(({ data }) => setRooms(data.rooms))
			.catch(error => { if (!controller.signal.aborted) report(error); });
		return () => controller.abort();
	}, []);
	async function enter(path) {
		setBusy(true);
		try {
			const { data } = await api.post(root + path);
			navigate("/rooms/" + data.code);
		} catch (error) {
			report(error);
		} finally {
			setBusy(false);
		}
	}
	return <>
		<p className={label}>Movie rooms</p>
		<h1 className="text-4xl sm:text-6xl font-bold mt-4 mb-9 tracking-tight">Pick a movie together</h1>
		<div className="grid md:grid-cols-2 gap-5">
			<section className={panel + " bg-gradient-to-br from-violet-950 to-zinc-900"}>
				<Film className="text-violet-300 mb-5" />
				<h2 className="text-2xl font-semibold">Host a movie night</h2>
				<p className="text-zinc-300 mt-2 mb-6">Invite friends, build a shortlist and vote together.</p>
				<button className={primary} disabled={busy} onClick={() => enter("")}>Create room</button>
			</section>
			<form className={panel} onSubmit={e => { e.preventDefault(); enter("/" + code + "/join"); }}>
				<Users className="text-violet-300 mb-5" />
				<h2 className="text-2xl font-semibold">Join a room</h2>
				<label htmlFor="invite" className="block text-zinc-300 mt-2 mb-6">Enter the six-character invitation code.</label>
				<div className="flex gap-2">
					<input className={input + " font-mono tracking-widest"} id="invite" value={code} maxLength={6}
						required pattern="[A-Z0-9]{6}" placeholder="ABC123" onChange={e => setCode(e.target.value.trim().toUpperCase())} />
					<button className={primary} disabled={busy || !/^[A-Z0-9]{6}$/.test(code)}>Join</button>
				</div>
			</form>
		</div>
		{rooms.length > 0 && <section className="mt-10">
			<h2 className="text-xl font-semibold mb-4">Recent rooms</h2>
			{rooms.map(item => <Link key={item.code} to={"/rooms/" + item.code}
				className="flex gap-5 items-center border-b border-zinc-800 py-4 hover:text-violet-300">
				<span className="font-mono tracking-widest">{item.code}</span>
				<span className="text-zinc-400 capitalize">{item.status}</span><ArrowRight className="ml-auto" size={18} />
			</Link>)}
		</section>}
	</>;
}

function Session() {
	const { code } = useParams();
	const { room, state, busy, act } = useRoom(code);
	const [query, setQuery] = useState("");
	const [results, setResults] = useState(null);
	const [profile, setProfile] = useState(null);
	const [searching, setSearching] = useState(false);
	const [discovery, setDiscovery] = useState(null);
	const [finding, setFinding] = useState(false);
	async function discover() {
		setFinding(true);
		try {
			const { data } = await api.get(root + "/" + code + "/suggestions", { timeout: 20000 });
			setDiscovery(data);
		} catch (error) {
			report(error);
		} finally {
			setFinding(false);
		}
	}
	const searchRequest = useRef(null);
	useEffect(() => {
		const controller = new AbortController();
		api.get("/api/v1/profile", { signal: controller.signal }).then(({ data }) => setProfile(data)).catch(() => {});
		return () => { controller.abort(); searchRequest.current?.abort(); };
	}, []);
	async function search(e) {
		e.preventDefault();
		if (!query.trim()) return;
		searchRequest.current?.abort();
		const controller = new AbortController();
		searchRequest.current = controller;
		setSearching(true);
		setResults(null);
		try {
			const { data } = await api.post("/api/v1/search/movie", { query: query.trim() }, { signal: controller.signal });
			if (!controller.signal.aborted) setResults(data.content);
		} catch (error) {
			if (!controller.signal.aborted) report(error);
		} finally {
			if (!controller.signal.aborted) setSearching(false);
		}
	}
	async function copyInvite() {
		try {
			await navigator.clipboard.writeText(window.location.origin + "/rooms?invite=" + room.code);
			toast.success("Invitation link copied");
		} catch { toast.error("Share the six-character room code instead."); }
	}
	if (!room) return <p role="status">{state}… <Link className="underline" to="/rooms">Back to rooms</Link></p>;
	const open = room.status === "open";
	const closed = room.status === "closed";
	const self = room.participants.find(p => p.self);
	const ready = room.participants.filter(p => p.ready).length;
	const completed = room.participants.filter(p => p.voted === room.movies.length).length;
	const rankings = room.rankings ?? [];
	const best = rankings.filter(r => r.score != null && r.score === rankings[0].score);
	const topTitles = best.map(r => room.movies.find(m => m.movieId === r.movieId)?.title);
	const active = room.profileCount > 0 || rankings.some(r => r.signals.yes || r.signals.no);
	const canStart = room.participants.length >= 2 && room.movies.length > 0;
	return <>
		<div className="flex justify-between items-center mb-6">
			<Link to="/rooms" className="text-violet-300 hover:underline">← Movie rooms</Link>
			<span className="text-sm text-zinc-300" role="status">{closed ? "Closed" : state}</span>
		</div>
		<div className="grid lg:grid-cols-[300px_1fr] gap-7 items-start">
			<aside className={panel + " lg:sticky lg:top-5"}>
				<p className={label}>Room code</p>
				<div className="font-mono text-4xl font-bold tracking-widest mt-2">{room.code}</div>
				{open && <button className="mt-3 inline-flex items-center gap-2 text-violet-300" onClick={copyInvite}>
					<Copy size={16} />Copy invite link</button>}
				<h2 className="mt-6 pt-5 border-t border-zinc-700 font-semibold">Participants · {room.participants.length}</h2>
				<ul className="space-y-3 my-4">
					{room.participants.map(p => <li key={p.username} className="flex items-center gap-2 text-sm">
						{!closed && <span aria-label={p.online ? "Online" : "Offline"} role="img"
							className={"block rounded-full size-2 shrink-0 " + (p.online ? "bg-emerald-400" : "bg-zinc-500")} />}
						<span className="truncate">{p.username}{p.self && " (you)"}</span>
						{p.host && <span className="text-violet-300">Host</span>}
						{open && p.ready && <span className="ml-auto text-emerald-300">Ready</span>}
						{!open && <span className="ml-auto text-zinc-400">{p.voted}/{room.movies.length}</span>}
					</li>)}
				</ul>
				{open && room.movies.length > 0 && <div className="mb-4">
					<button type="button" aria-pressed={!!self?.ready} disabled={busy}
						className="w-full rounded-lg border border-violet-400 py-2 text-violet-100 disabled:opacity-50"
						onClick={() => act("ready", { ready: !self?.ready, shortlistVersion: room.shortlistVersion })}>
						{self?.ready ? "Undo ready" : "Ready to vote"}
					</button>
					<p aria-live="polite" className="text-xs text-zinc-400 mt-2">{ready} of {room.participants.length} ready. Changes to the shortlist reset readiness.</p>
				</div>}
				{!open && <p aria-live="polite" className="text-sm text-violet-200">{completed} of {room.participants.length} finished voting</p>}
				{room.isHost && open && <>
					<button disabled={busy || !canStart} className={primary + " w-full"} onClick={() => {
						if (ready === room.participants.length || window.confirm("Some participants have not marked themselves ready. Start voting anyway?")) act("start");
					}}>Start voting</button>
					<p className="text-xs mt-2 text-zinc-400">{canStart ? "Starting locks the shortlist and guest list." : "You need two people and one movie."}</p>
				</>}
				{!closed && <button disabled={busy} className="w-full mt-4 text-rose-300 hover:underline" onClick={() => {
					if (window.confirm(room.isHost ? "Close this room permanently and finalize the current votes?" : "Leave and remove your votes? You cannot rejoin after voting starts.")) {
						act(room.isHost ? "close" : "leave");
					}
				}}>{room.isHost ? "Close room" : "Leave room"}</button>}
			</aside>
			<section className="min-w-0">
				<p className={label}>{open ? "Nominations" : closed ? "Final results" : "Voting in progress"}</p>
				<h1 className="font-bold text-3xl sm:text-4xl mt-3 mb-3">{open ? "Build your shortlist" : closed ?
					(room.winners.length ? room.winners.join(" · ") : "No movie selected") : "Cast your votes"}</h1>
				<p className="text-zinc-400 mb-6">{open ? "Everyone can add movies. Searches are saved in your own history." :
					closed ? (room.winners.length > 1 ? "Tied for the most yes votes." : "Voting has ended.") :
						"The most yes votes win. You can change your choices until the host closes the room."}</p>
				{!closed && <section className="mb-6 rounded-2xl border border-violet-400/30 bg-gradient-to-br from-violet-950 to-zinc-900 p-5">
					<div className="flex items-center justify-between gap-3 flex-wrap">
						<h2 className="text-lg font-semibold">Group fit</h2>
						<span className="text-sm text-violet-200">{room.profileCount ?? 0} of {room.participants.length} profiles in use</span>
					</div>
					{room.movies.length > 0 && <p className="my-3 text-violet-100 break-words" aria-live="polite">
						{best.length ? "Top fit · " + topTitles.join(" / ") + " · " + best[0].score + "/100" :
							active ? "No clear fit yet. Check the trade-offs below." : "Use a profile or vote to compare the shortlist."}
					</p>}
					<p className="text-sm text-zinc-300 my-3">Use a copy of your <Link className="underline" to="/profile">taste profile</Link> until you opt out, leave or the room closes. Others see group totals and may infer choices in small groups.</p>
					<div className="flex flex-wrap gap-2">
						<button className="rounded-lg border border-violet-300 px-3 py-2 text-sm" disabled={busy}
							onClick={() => act("taste", { enabled: !room.usingTaste })}>{room.usingTaste ? "Stop using my profile" : "Use my profile"}</button>
						{open && room.movies.length < 10 && room.profileCount > 0 && <button
							className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold disabled:opacity-50"
							disabled={busy || finding} onClick={discover}>{finding ? "Finding movies…" : "Find group picks"}</button>}
					</div>
					<details className="mt-4 text-sm text-zinc-300">
						<summary className="cursor-pointer">How group fit works</summary>
						<p className="mt-2">Each person starts at 50. A favorite genre adds 30, a preferred language adds 20. Missing a stated preference costs 15 for genre or 10 for language. Unknown details are neutral. We average the group mean and the lowest score equally.</p>
						<p className="mt-2">A Yes replaces your preferences with 100 for that movie. A No rules it out as a suggestion. Skip keeps your preferences. Exclusions and runtime limits must be checked and respected. The final vote still decides the winner.</p>
					</details>
					{open && discovery?.version === room.version && discovery && room.movies.length < 10 && <div className="mt-5">
						<h3 className="font-semibold">Beyond your shortlist</h3>
						{!discovery.suggestions.length && <p className="text-sm mt-2">No suitable picks in the popular and top-rated sample. Try a manual nomination.</p>}
						{discovery.suggestions.map(pick => <div key={pick.movieId} className="flex flex-wrap items-center gap-3 py-3 border-t border-white/10 mt-2">
							<div className="flex-1 min-w-40">
								<Link className="font-semibold hover:underline" to={"/watch/movie/" + pick.movieId}>{pick.title}</Link>
								<p className="text-violet-200 text-sm">{pick.score}/100 {pick.runtime > 0 && " · " + pick.runtime + " min"}</p>
								<p className="text-sm text-zinc-300">{explainFit(pick)}</p>
							</div>
							<button className="px-3 py-2 rounded-lg bg-violet-700 text-sm" disabled={busy} onClick={() => act("add", { movieId: pick.movieId })}>Nominate</button>
						</div>)}
					</div>}
				</section>}
				{open && room.movies.length < 10 && <>
					<form onSubmit={search} className="flex gap-2">
						<input className={input} aria-label="Movie title" maxLength={150} placeholder="Search for a movie" value={query}
							onChange={e => { searchRequest.current?.abort(); setSearching(false); setQuery(e.target.value); setResults(null); }} />
						<button disabled={searching || !query.trim()} className={primary} aria-label="Search movies"><Search size={20} /></button>
					</form>
					{searching && <p role="status">Searching…</p>}
					{results && <div className="mt-3 max-h-64 overflow-auto bg-zinc-900 rounded-lg p-3">
						{!results.length && <p>No movies found</p>}
						{results.map(m => {
							const added = room.movies.some(item => item.movieId === m.id);
							return <button key={m.id} disabled={added || busy} onClick={() => act("add", { movieId: m.id })}
								className="flex w-full items-center text-left gap-3 py-2 px-2 hover:bg-zinc-800 disabled:text-zinc-500">
								{m.title} {m.release_date?.slice(0, 4)}
								<span className="ml-auto">{added ? "Added" : <Plus size={18} />}</span>
							</button>;
						})}
						<button onClick={() => setResults(null)} className="text-sm text-violet-300 p-2">Hide results</button>
					</div>}
				</>}
				<h2 className="mt-7 mb-3 text-lg font-semibold">Shortlist · {room.movies.length}{open && "/10"}</h2>
				{!room.movies.length && <p className={panel}>No nominations yet.</p>}
				<div className="space-y-4">
					{room.movies.map(m => <article key={m.movieId} className={panel + " flex gap-4"}>
						{m.poster && <img src={SMALL_IMG_BASE_URL + m.poster} alt="" className="w-16 sm:w-24 rounded-lg self-start" />}
						<div className="flex-1 min-w-0">
							<Link className="font-bold text-lg hover:underline" to={"/watch/movie/" + m.movieId}>{m.title}</Link>
							<p className="text-sm text-zinc-400">{[m.year, m.runtime && m.runtime + " min"].filter(Boolean).join(" · ")}</p>
							<p className="text-xs text-violet-300 mt-2">{preferenceNotes(m, profile).join(" · ")}</p>
							{active && rankings.filter(r => r.movieId === m.movieId).map(r =>
								<div key={r.movieId} className="mt-3 text-sm border-t border-zinc-700 pt-2">
									<strong className={r.status === "match" ? "text-emerald-300" : "text-amber-200"}>
										{r.score != null ? "Group fit · " + r.score + "/100" :
											r.status === "conflict" ? "Preference conflict" : r.status === "unverified" ? "Missing details" : "No positive signal"}
									</strong>
									<p className="text-zinc-300">{explainFit(r)}</p>
								</div>)}
							{open && room.isHost && <button disabled={busy} onClick={() => act("remove", { movieId: m.movieId })}
								className="text-sm text-rose-300 mt-3">Remove</button>}
							{!open && <div className="mt-4 flex gap-2 flex-wrap" role="group" aria-label={m.title}>
								{["yes", "no", "skip"].map(choice => <button key={choice} disabled={closed || busy}
									aria-pressed={m.choice === choice} onClick={() => act("vote", { choice, movieId: m.movieId })}
									className={"capitalize border rounded-lg px-3 py-2 text-sm " + (m.choice === choice ?
										"border-violet-400 bg-violet-800" : "border-zinc-600 enabled:hover:bg-zinc-800")}>
									{choice} · {m.counts[choice]}</button>)}
							</div>}
						</div>
					</article>)}
				</div>
			</section>
		</div>
	</>;
}

export default function RoomsPage() {
	const { code } = useParams();
	return <div className="min-h-screen bg-zinc-950 text-white">
		<Navbar />
		<main className="max-w-6xl mx-auto px-5 py-10">
			{code && /^[a-z0-9]{6}$/i.test(code) ? <Session key={code} /> : <Lobby />}
		</main>
	</div>;
}
