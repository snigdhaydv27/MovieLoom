import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "../utils/axios";
import Navbar from "../components/navbar";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ReactPlayer from "react-player";
import { ORIGINAL_IMG_BASE_URL, SMALL_IMG_BASE_URL } from "../utils/constants";
import { formatReleaseDate } from "../utils/dateFunction";
import { preferenceNotes } from "../utils/taste";
import WatchPageOuter from  "../components/watchPageOuter";

const WatchPage = () => {
	const { type: contentType, id } = useParams();
	const [trailers, setTrailers] = useState(null);
	const [trailerError, setTrailerError] = useState(false);
	const [playbackError, setPlaybackError] = useState(false);
	const [currentTrailerIdx, setCurrentTrailerIdx] = useState(0);
	const [loading, setLoading] = useState(true);
	const [content, setContent] = useState({});
	const [similarContent, setSimilarContent] = useState([]);
	const [error, setError] = useState("");

	const sliderRef = useRef(null);
	const [profile, setProfile] = useState(null);

	useEffect(() => {
		if (contentType !== "movie") return;
		const controller = new AbortController();
		axios.get("/api/v1/profile", { signal: controller.signal })
			.then(({ data }) => { if (!controller.signal.aborted) setProfile(data); })
			.catch(() => { if (!controller.signal.aborted) setProfile(null); });
		return () => controller.abort();
	}, [contentType]);

	useEffect(() => {
		const controller = new AbortController();
		const get = endpoint => axios.get(`/api/v1/${contentType}/${id}/${endpoint}`, { signal: controller.signal });
		const active = () => !controller.signal.aborted;
		get("details").then(({ data }) => {
			if (active()) setContent(data.content);
		}).catch(err => {
			if (!active()) return;
			setContent(null);
			setError(err.response?.status === 404 ? "Content not found" : "Unable to load title. Please retry.");
		}).finally(() => { if (active()) setLoading(false); });
		get("trailers").then(({ data }) => {
			if (active()) setTrailers(data.trailers.filter(video =>
				video.site === "YouTube" && video.type === "Trailer" && video.key));
		}).catch(() => { if (active()) setTrailerError(true); });
		get("similar").then(({ data }) => { if (active()) setSimilarContent(data.similar ?? []); })
			.catch(() => { if (active()) setSimilarContent([]); });
		return () => controller.abort();
	}, [contentType, id]);

	const handleNext = () => {
		setPlaybackError(false);
		if (currentTrailerIdx < trailers.length - 1) setCurrentTrailerIdx(currentTrailerIdx + 1);
	};
	const handlePrev = () => {
		setPlaybackError(false);
		if (currentTrailerIdx > 0) setCurrentTrailerIdx(currentTrailerIdx - 1);
	};

	const scrollLeft = () => {
		if (sliderRef.current) sliderRef.current.scrollBy({ left: -sliderRef.current.offsetWidth, behavior: "smooth" });
	};
	const scrollRight = () => {
		if (sliderRef.current) sliderRef.current.scrollBy({ left: sliderRef.current.offsetWidth, behavior: "smooth" });
	};

	if (loading)
		return (
			<div className='min-h-screen bg-black p-10'>
				<WatchPageOuter/>
			</div>
		);

	if (!content) {
		return (
			<div className='bg-black text-white h-screen'>
				<div className='max-w-6xl mx-auto'>
					<Navbar />
					<div className='text-center mx-auto px-4 py-8 h-full mt-40'>
						<h2 className='text-2xl sm:text-5xl font-bold text-balance'>{error || "Content not found"}</h2>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className='bg-black min-h-screen text-white'>
			<div className='mx-auto container px-4 py-8 h-full'>
				<Navbar />

				{trailers?.[currentTrailerIdx] && (
					<div className='flex justify-between items-center mb-4'>
						<button
							className={`
							bg-gray-500/70 hover:bg-gray-500 text-white py-2 px-4 rounded ${
								currentTrailerIdx === 0 ? "opacity-50 cursor-not-allowed " : ""
							}}
							`}
							aria-label="Previous trailer"
							disabled={currentTrailerIdx === 0}
							onClick={handlePrev}
						>
							<ChevronLeft size={24} />
						</button>

						<button
							className={`
							bg-gray-500/70 hover:bg-gray-500 text-white py-2 px-4 rounded ${
								currentTrailerIdx === trailers.length - 1 ? "opacity-50 cursor-not-allowed " : ""
							}}
							`}
							aria-label="Next trailer"
							disabled={currentTrailerIdx === trailers.length - 1}
							onClick={handleNext}
						>
							<ChevronRight size={24} />
						</button>
					</div>
				)}

				<div className="mb-8 text-center">
					{trailerError ? <p role="alert">Could not load trailers. Refresh to retry.</p>
						: !trailers ? <p role="status">Loading trailers…</p>
						: !trailers.length ? <p>No trailers available for {content.title || content.name}</p>
						: playbackError ? <p role="alert">Trailer unavailable. <a className="underline"
							href={"https://www.youtube.com/watch?v=" + trailers[currentTrailerIdx].key}
							target="_blank" rel="noopener noreferrer">Open on YouTube</a></p>
						: <div className="aspect-video max-w-5xl mx-auto">
							<ReactPlayer
								key={trailers[currentTrailerIdx].key}
								controls={true}
								width="100%"
								height="100%"
								className="overflow-hidden rounded-lg"
								url={`https://www.youtube.com/watch?v=${trailers[currentTrailerIdx].key}`}
								onError={() => setPlaybackError(true)}
							/>
						</div>}
				</div>

				{/* movie details */}
				<div
					className='flex flex-col md:flex-row items-center justify-between gap-20 
				max-w-6xl mx-auto'
				>
					<div className='mb-4 md:mb-0'>
						<h2 className='text-5xl font-bold text-balance'>{content?.title || content?.name}</h2>

						<p className='mt-2 text-lg'>
							{formatReleaseDate(content?.release_date || content?.first_air_date)}
						</p>
						<div className="flex flex-wrap gap-2 mt-3">
							{preferenceNotes(content, profile).map(note => (
								<Link key={note} to="/profile" className="text-sm rounded-full px-3 py-1 bg-violet-950 text-violet-100 hover:underline">{note}</Link>
							))}
						</div>
						<p className='mt-4 text-lg'>{content?.overview}</p>
					</div>
					{content.poster_path && <img
						src={ORIGINAL_IMG_BASE_URL + content?.poster_path}
						alt='Poster image'
						className='max-h-[600px] rounded-md'
					/>}
				</div>

				{similarContent.length > 0 && (
					<div className='mt-12 max-w-5xl mx-auto relative'>
						<div className="flex items-center gap-2 mb-4">
							<h3 className="text-3xl font-bold mr-auto">Similar {contentType === "movie" ? "movies" : "TV shows"}</h3>
							{similarContent.length > 1 && <>
								<button aria-label="Previous similar titles" className="p-2 rounded-full bg-myColor-500" onClick={scrollLeft}>
									<ChevronLeft />
								</button>
								<button aria-label="Next similar titles" className="p-2 rounded-full bg-myColor-500" onClick={scrollRight}>
									<ChevronRight />
								</button>
							</>}
						</div>

						<div className='flex overflow-x-scroll scrollbar-hide gap-4 pb-4' ref={sliderRef}>
							{similarContent.map((content) => {
								return (
									<Link key={content.id} to={`/watch/${contentType}/${content.id}`} className='w-52 flex-none'>
										{content.poster_path && <img loading="lazy"
											src={SMALL_IMG_BASE_URL + content.poster_path}
											alt='Poster path'
											className='w-full h-auto rounded-md'
										/>}
										<h4 className='mt-2 text-lg font-semibold'>{content.title || content.name}</h4>
									</Link>
								);
							})}


						</div>
					</div>
				)}
			</div>
		</div>
	);
};
export default WatchPage;
