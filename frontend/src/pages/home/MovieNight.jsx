import { useState } from "react";

// These fictional films each start with two yes votes from three friends.
// The preview never creates a room or submits a ballot.
const films = ["Midnight Orbit", "The Last Train"];

export default function MovieNight() {
	const [votes, setVotes] = useState({});
	const leaders = films.filter(title => votes[title] === "Yes");
	const result = leaders.length === 1
		? leaders[0] + " leads with 3 yes votes."
		: "Tied at " + (leaders.length ? 3 : 2) + " yes votes each.";

	return (
		<section className="night" id="movie-night" aria-labelledby="night-heading">
			<div className="night-inner">
				<div>
					<p className="eyebrow">Movie nights with ZenG</p>
					<h2 id="night-heading">What should we <em>watch tonight?</em></h2>
					<ol>
						<li><strong>Invite your friends</strong>Share a movie room link or a six-character code.</li>
						<li><strong>Find a film together</strong>Use taste profiles for suggestions, see why they fit and vote on your shortlist.</li>
						<li><strong>Set a date</strong>Save the pick to your group watchlist, schedule a screening and keep track of what you’ve watched.</li>
					</ol>
				</div>
				<div className="ballot">
					<div className="ballot-header">
						<h3>Try a vote</h3>
						<span>Demo room</span>
					</div>
					<p>Three friends have voted. Add your votes below.</p>
					{films.map(title => (
						<div key={title} className="ballot-film">
							<div className="ballot-art" aria-hidden="true" />
							<div>
								<div className="ballot-header">
									<strong>{title}</strong>
									<small>{votes[title] === "Yes" ? 3 : 2} yes</small>
								</div>
								<div role="group" aria-label={title}>
									{["Yes", "No", "Skip"].map(choice => (
										<button key={choice} type="button" aria-pressed={votes[title] === choice}
											onClick={() => setVotes(previous => ({ ...previous, [title]: choice }))}>
											{choice}
										</button>
									))}
								</div>
							</div>
						</div>
					))}
					<div className="ballot-header">
						<output>{result}</output>
						<button type="button" onClick={() => setVotes({})}>Reset</button>
					</div>
				</div>
			</div>
		</section>
	);
}
