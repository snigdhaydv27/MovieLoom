import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CalendarDays, Film, Plus, RefreshCw, Users } from "lucide-react";
import toast from "react-hot-toast";
import Navbar from "../components/navbar";
import api from "../utils/axios";
import "./social.css";

const SocialContext = createContext(null);
const root = "/api/v1/social";
const format = value => new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function unreadCount(data) {
	return data.connections.filter(c => c.state === "received").length +
		data.groups.filter(g => g.unread).length + data.invitations.length;
}

function Inbox() {
	const { data, send, select } = useContext(SocialContext);
	const requests = data.connections.filter(c => c.state === "received");
	const updates = data.groups.filter(g => g.unread);
	const count = unreadCount(data);
	return <section id="notifications">
		<h2><Bell /> Notifications <small>{count}</small></h2>
		{!count && <p>No pending requests or unread group updates.</p>}
		{requests.map(c => <div className="notice" key={c.id}>
			<b>{c.username}</b> wants to be friends.
			<div className="actions">
				<button className="primary" onClick={() => send("/friends/" + c.id, { action: "accept" })}>Accept</button>
				<button onClick={() => send("/friends/" + c.id, { action: "remove" })}>Decline</button>
			</div>
		</div>)}
		{data.invitations.map(g => <div className="notice" key={g.id}>
			<b>{g.from}</b> invited you to {g.name}.
			<div className="actions">
				<button className="primary" onClick={() => send("/groups/" + g.id, { action: "join" }, g.id)}>Join group</button>
				<button onClick={() => send("/groups/" + g.id, { action: "decline" })}>Decline</button>
			</div>
		</div>)}
		{updates.map(g => <div className="notice" key={g.id}>
			<b>{g.name}</b><p>{g.latest}</p>
			<div className="actions">
				<button onClick={async () => {
					await select(g.id, "Activity");
					document.querySelector(".social-grid")?.scrollIntoView();
				}}>View updates</button>
			</div>
		</div>)}
	</section>;
}

function Friends() {
	const { data, send } = useContext(SocialContext);
	const friends = data.connections.filter(c => c.state !== "received");
	async function request(e) {
		e.preventDefault();
		const form = e.currentTarget;
		if (await send("/friends", { username: form.elements.friend.value })) form.reset();
	}
	return <section>
		<h2><Users /> Friends</h2>
		<form onSubmit={request}>
			<input aria-label="Exact username" name="friend" placeholder="Exact username" required maxLength={40} />
			<button className="primary">Send request</button>
		</form>
		{friends.map(c => <div className="row" key={c.id}>
			<span>{c.username}{c.state === "sent" && <small> Pending</small>}</span>
			<button onClick={() => {
				if (c.state === "sent" || window.confirm("Remove this friend? Existing groups and invitations stay separate.")) {
					send("/friends/" + c.id, { action: "remove" });
				}
			}}>{c.state === "sent" ? "Cancel" : "Unfriend"}</button>
		</div>)}
	</section>;
}

function Members() {
	const { data, change } = useContext(SocialContext);
	const { members, invites, owner } = data.group;
	const available = data.connections.filter(c => c.state === "friend" &&
		!members.includes(c.username) && !invites.includes(c.username));
	return <>
		<h3>Members</h3>
		{members.map((name, i) => <div key={name} className="row">
			<span>{name}</span>
			{i === 0 ? <small>Owner</small> : owner && <button onClick={() => {
				if (window.confirm("Remove " + name + " from this group?")) change("kick", { username: name });
			}}>Remove</button>}
		</div>)}
		{owner && <>
			<h3>Invite friends</h3>
			{!available.length && <p>Only accepted friends who aren’t already invited can join.</p>}
			{available.map(c => <div key={c.id} className="row">
				{c.username}<button onClick={() => change("invite", { username: c.username })}>Invite</button>
			</div>)}
			{invites.map(name => <div key={name} className="row">
				{name}<button onClick={() => change("revoke", { username: name })}>Withdraw invitation</button>
			</div>)}
		</>}
		<button className="danger" onClick={() => {
			if (window.confirm(owner ? "Delete this group and its viewing history for everyone?" : "Leave this group?")) {
				change(owner ? "delete" : "leave");
			}
		}}>{owner ? "Delete group" : "Leave group"}</button>
	</>;
}

function MovieSearch() {
	const { data, change } = useContext(SocialContext);
	const [results, setResults] = useState(null);
	const [loading, setLoading] = useState(false);
	const current = useRef(null);
	useEffect(() => () => current.current?.abort(), []);
	async function search(e) {
		e.preventDefault();
		const query = e.currentTarget.elements.movie.value.trim();
		if (!query) return;
		current.current?.abort();
		const controller = new AbortController();
		current.current = controller;
		setLoading(true);
		setResults(null);
		try {
			const response = await api.post("/api/v1/search/movie", { query }, { signal: controller.signal });
			if (!controller.signal.aborted) setResults(response.data.content);
		} catch {
			if (!controller.signal.aborted) toast.error("Movie search failed. Try again.");
		} finally {
			if (!controller.signal.aborted) setLoading(false);
		}
	}
	return <>
		<form onSubmit={search}>
			<input name="movie" aria-label="Movie title" placeholder="Find a movie to add" required maxLength={150}
				onChange={() => { current.current?.abort(); setLoading(false); setResults(null); }} />
			<button className="primary">{loading ? "Searching…" : "Find movies"}</button>
		</form>
		{results && <div className="matches">
			<div className="row">Search results <button onClick={() => setResults(null)}>Close</button></div>
			{!results.length && <p>No matches found.</p>}
			{results.map(movie => <div key={movie.id} className="row">
				<span>{movie.title} <small>{movie.release_date?.slice(0, 4)}</small></span>
				{data.group.queue.some(m => m.movieId === movie.id) ? <small>Added</small> :
					<button onClick={() => change("add", { movieId: movie.id })}><Plus /> Add</button>}
			</div>)}
		</div>}
	</>;
}

function Movies() {
	const { data, change, tab } = useContext(SocialContext);
	const [editing, setEditing] = useState(null);
	const history = tab === "History";
	const items = history ? data.group.history : [...data.group.queue].sort((a, b) =>
		(a.scheduledFor || "z").localeCompare(b.scheduledFor || "z"));
	return <>
		{!history && <MovieSearch />}
		<h3>{history ? "Watched together" : "Group watchlist"} · {items.length}</h3>
		{!items.length && <p>{history ? "Mark a movie watched to record a group viewing." : "Search for a film above to start planning."}</p>}
		{items.map(movie => <article key={movie._id}>
			{movie.poster ? <img loading="lazy" src={"https://image.tmdb.org/t/p/w154" + movie.poster} alt="" /> :
				<div className="placeholder"><Film /></div>}
			<div className="details">
				<Link to={"/watch/movie/" + movie.movieId}>{movie.title}</Link>
				{history ? <p>Marked watched by {movie.recordedBy} · {format(movie.watchedAt)}</p> : <>
					<p>Added by {movie.addedBy}</p>
					{movie.scheduledFor && <time dateTime={movie.scheduledFor}><CalendarDays /> {format(movie.scheduledFor)}</time>}
					<div className="actions">
						<button className="primary" onClick={() => setEditing(editing?.id === movie._id ? null : { id: movie._id, version: data.group.version })}>
							{editing?.id === movie._id ? "Close" : movie.scheduledFor ? "Reschedule" : "Schedule"}
						</button>
						<button onClick={() => {
							if (window.confirm("Move this movie to group viewing history?")) change("watch", { item: movie._id });
						}}>Mark watched</button>
						<button onClick={() => {
							if (window.confirm("Remove this movie from the group watchlist?")) change("remove", { item: movie._id });
						}}>Remove</button>
					</div>
				</>}
			</div>
			{editing?.id === movie._id && !history && <form className="schedule" onSubmit={async e => {
				e.preventDefault();
				const value = e.currentTarget.elements.when.value;
				const date = new Date(value);
				if (!(date > new Date()) || date.getHours() !== Number(value.slice(11, 13))) {
					return toast.error("Choose a valid future local time.");
				}
				if (await change("schedule", { item: movie._id, version: editing.version, time: date.toISOString() })) setEditing(null);
			}}>
				<label>Movie night · {Intl.DateTimeFormat().resolvedOptions().timeZone}
					<input name="when" type="datetime-local" required />
				</label>
				<button className="primary">Save time</button>
				{movie.scheduledFor && <button type="button" onClick={async () => {
					if (await change("schedule", { item: movie._id, version: editing.version, time: null })) setEditing(null);
				}}>Cancel screening</button>}
			</form>}
		</article>)}
	</>;
}

function Group() {
	const { data, tab, setTab, change } = useContext(SocialContext);
	const { group } = data;
	if (!group) return <section className="empty">
		<Film />
		<h2>Plan your first movie night</h2>
		<p>Create a group, invite friends and pick a film together. Only members can see the list and viewing history.</p>
	</section>;
	return <section className="board">
		<div className="eyebrow">Private group</div>
		<h2>{group.name}</h2>
		<p>{group.members.length} {group.members.length === 1 ? "member" : "members"} · {group.queue.length} on the list</p>
		<div className="tabs">
			{["Watchlist", "History", "Members", "Activity"].map(name =>
				<button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</button>)}
		</div>
		{tab === "Members" ? <Members /> : tab === "Activity" ? <>
			{data.groups.find(g => g.id === group.id)?.unread &&
				<button onClick={() => change("seen")}>Mark as read</button>}
			{!group.activity.length && <p>New group activity will appear here.</p>}
			{group.activity.map(entry => <div className="notice" key={entry._id}>
				{entry.message}<p>{format(entry.at)}</p>
			</div>)}
		</> : <Movies key={tab} />}
	</section>;
}

export default function Social() {
	const [data, setData] = useState(null);
	const [busy, setBusy] = useState(true);
	const [error, setError] = useState("");
	const [tab, setTab] = useState("Watchlist");
	const current = useRef(null);

	async function load(id, nextTab) {
		const controller = new AbortController();
		current.current?.abort();
		current.current = controller;
		setBusy(true);
		setError("");
		try {
			const { signal } = controller;
			const response = await api.get(root, { params: id ? { group: id } : {}, signal }).catch(err => {
				// The selected group may have been deleted or access revoked in another tab.
				if (!id || signal.aborted || err.response?.status !== 404) throw err;
				setData(null);
				setTab("Watchlist");
				setError("That group is no longer available.");
				return api.get(root, { signal });
			});
			if (!controller.signal.aborted) {
				setData(response.data);
				if (nextTab) setTab(nextTab);
			}
		} catch (err) {
			if (!controller.signal.aborted) {
				setData(null);
				setError(err.response?.data?.message || "Couldn’t load your groups. Try refreshing.");
			}
		} finally {
			if (!controller.signal.aborted) setBusy(false);
		}
	}
	useEffect(() => {
		load();
		return () => current.current?.abort();
	}, []);

	// Only refresh an idle screen when the user returns. No background polling.
	const activeGroup = data?.group?.id;
	useEffect(() => {
		if (busy || !data) return;
		const resume = () => {
			if (!document.hidden) load(activeGroup);
		};
		document.addEventListener("visibilitychange", resume);
		return () => document.removeEventListener("visibilitychange", resume);
	}, [activeGroup, busy, data]);

	async function send(path, body, selected = data.group?.id) {
		const controller = new AbortController();
		current.current = controller;
		setBusy(true);
		setError("");
		try {
			const result = await api.post(root + path, body, { signal: controller.signal });
			if (controller.signal.aborted) return false;
			const id = result.data.id ?? selected;
			await load(id, id !== data.group?.id ? "Watchlist" : null);
			return true;
		} catch (err) {
			if (!controller.signal.aborted) {
				const message = err.response?.data?.message || "Couldn’t save changes. Refresh and try again.";
				if (err.response?.status === 409) await load(activeGroup);
				if (err.response?.status === 404 && path !== "/friends") await load();
				setError(message);
				setBusy(false);
			}
			return false;
		}
	}

	function change(action, fields) {
		return send("/groups/" + data.group.id, { action, version: data.group.version, ...fields },
			["delete", "leave"].includes(action) ? null : data.group.id);
	}

	return <div className="social-page">
		<Navbar />
		<main className="social">
			<Link className="eyebrow" to="/dashboard">Dashboard</Link>
			<div className="title">
				<h1>Friends &amp; watchlists</h1>
				<div className="tools">
					{data && <a href="#notifications" aria-label={unreadCount(data) + " notifications"}>
						<Bell size={18} /> {unreadCount(data)}
					</a>}
					<button disabled={busy} onClick={() => load(activeGroup)}><RefreshCw /> Refresh</button>
				</div>
			</div>
			{error && <p role="alert">{error}</p>}
			{busy && !data && <p role="status">Loading your groups…</p>}
			{data && <SocialContext.Provider value={{ data, select: load, send, change, tab, setTab }}>
				<fieldset className="social-grid" disabled={busy} aria-busy={busy}>
					<aside>
						<section>
							<h2><Film /> My groups</h2>
							{data.groups.map(g => <button key={g.id} className="group-link"
								aria-pressed={data.group?.id === g.id} onClick={() => load(g.id, "Watchlist")}>
								{g.name}{g.unread && <small>New</small>}
							</button>)}
							<form onSubmit={async e => {
								e.preventDefault();
								const form = e.currentTarget;
								if (await send("/groups", { name: form.elements.groupName.value })) form.reset();
							}}>
								<input name="groupName" aria-label="Group name" placeholder="Group name" maxLength={50} required />
								<button className="primary"><Plus /> Create</button>
							</form>
						</section>
						<Inbox />
						<Friends />
					</aside>
					<Group key={data.group?.id} />
				</fieldset>
			</SocialContext.Provider>}
		</main>
	</div>;
}
