import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ChevronRight, Plus } from "lucide-react";
import Navbar from "../components/navbar";
import useAuthStore from "../stores/authUser";
import api from "../utils/axios";
import "./dashboard.css";

const choices = { yes: "Yes", no: "No", skip: "Skip" };
const statusLabels = { open: "Nominating", voting: "Voting", closed: "Closed" };

export default function Dashboard() {
	const username = useAuthStore(state => state.user.username);
	const [data, setData] = useState(null);
	const [failed, setFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);

	useEffect(() => {
		const controller = new AbortController();
		api.get("/api/v1/dashboard", { signal: controller.signal })
			.then(response => { if (!controller.signal.aborted) setData(response.data); })
			.catch(() => { if (!controller.signal.aborted) setFailed(true); });
		return () => controller.abort();
	}, [attempt]);

	const total = data ? data.votes.yes + data.votes.no + data.votes.skip : 0;
	return <div className="dashboard min-h-screen">
		<Navbar />
		<main className="max-w-7xl mx-auto px-5 py-12">
			<header className="flex flex-wrap gap-6 justify-between items-center mb-10">
				<div className="min-w-0">
					<p className="eyebrow">Your dashboard</p>
					<h1 className="text-4xl md:text-6xl tracking-tight font-bold break-words">Hello, {username}</h1>
				</div>
				<div className="flex flex-wrap gap-3">
					<Link to="/social" className="rounded-xl flex items-center gap-2 px-5 py-3 font-bold bg-violet-600 hover:bg-violet-500">
						Friends &amp; watchlists <ArrowUpRight size={18} />
					</Link>
					<Link to="/rooms" className="sunset rounded-xl flex items-center gap-2 px-5 py-3 font-bold">
						<Plus size={18} /> Create or join a room
					</Link>
				</div>
			</header>
			{failed ? <p role="alert">Couldn’t load your dashboard. <button className="underline" onClick={() => {
				setFailed(false);
				setAttempt(n => n + 1);
			}}>Retry</button></p> : !data ? <p role="status">Loading your activity…</p> : <>
				<p className="text-sm text-zinc-400 mb-4">Room activity · Up to {data.limit} of your most recently updated rooms</p>
				<div className="grid gap-5 lg:grid-cols-2">
					<section>
						<h2>Your votes</h2>
						{total ? <>
							<div className="flex items-center gap-7 mt-6">
								<div className="vote-wheel" aria-hidden="true" style={{
									"--yes": 100 * data.votes.yes / total + "%",
									"--cast": 100 * (total - data.votes.skip) / total + "%",
								}}><strong>{total}</strong></div>
								<dl className="flex-1">
									{Object.entries(choices).map(([key, label]) =>
										<div key={key} className="flex justify-between py-2">
											<dt className={key}>{label}</dt><dd>{data.votes[key]}</dd>
										</div>)}
								</dl>
							</div>
							<p>Only your latest vote per movie in each room counts.</p>
						</> : <p>Vote on a shortlist to see your yes, no and skip breakdown.</p>}
					</section>
					<section>
						<h2>Genres you voted yes on</h2>
						{data.genres.length ? <>
							{data.genres.map(([name, count]) => <div className="mt-4" key={name}>
								<div className="flex justify-between text-sm mb-2"><span>{name}</span><span>{count}</span></div>
								<div className="rounded-full bg-white/10"><div className="rounded-full h-2 bg-violet-300"
									style={{ width: 100 * count / data.genres[0][1] + "%" }} /></div>
							</div>)}
							<p>Top five by yes votes. A movie can have several genres.</p>
						</> : <p>Say yes to films with genre information to see your top genres.</p>}
					</section>
					<section>
						<h2>Recent rooms <Link to="/rooms">All rooms <ArrowUpRight size={16} /></Link></h2>
						<p>{data.roomCount} rooms analyzed · {data.hosted} hosted by you</p>
						{data.recent.map(room => <Link key={room.code} to={"/rooms/" + room.code}
							className="flex gap-3 items-center py-4 border-b border-white/10 hover:text-violet-200">
							<div className="flex-1 min-w-0">
								<b className="tracking-wider">{room.code}</b>
								<div className="text-sm text-zinc-400 truncate">{room.winners.length
									? room.winners.join(" / ") : room.members + (room.members === 1 ? " member" : " members")}</div>
							</div>
							<span className="text-sm">{statusLabels[room.status]}</span><ChevronRight size={16} />
						</Link>)}
						{!data.recent.length && <p>Start your first movie night or join with an invitation code.</p>}
					</section>
					<div className="grid gap-5">
						<section>
							<h2>Group picks</h2>
							{data.decided ? <>
								<strong className="block text-4xl mt-4 text-orange-300">{data.backed} of {data.decided}</strong>
								<p>Rooms where you backed a winner, out of all rooms with a final pick.</p>
							</> : <p>When a room closes with a winner, see how often you backed the group’s pick.</p>}
						</section>
						<section>
							<h2>Taste profile <Link to="/profile">Edit profile <ArrowUpRight size={16} /></Link></h2>
							{data.favorites.length ? <ul className="flex gap-2 flex-wrap mt-5">
								{data.favorites.map(name => <li key={name} className="text-violet-200 text-sm rounded-full px-3 py-1 bg-violet-400/10">{name}</li>)}
							</ul> : <p>Choose favorite genres to personalize room suggestions.</p>}
						</section>
					</div>
				</div>
			</>}
		</main>
	</div>;
}
