import { Link } from "react-router-dom";
import Navbar from "../../components/navbar";
import { Info, Play } from "lucide-react";
import useGetTrendingContent from "../../hooks/useGetTrendingContent";
import { MOVIE_CATEGORIES, TV_CATEGORIES } from "../../utils/constants";
import { useContentStore } from "../../stores/content";
import MovieSlider from "../../components/movieSlider";
import useAuthStore from "../../stores/authUser";
import { useState } from "react";

const HomeScreen = () => {
	const { trendingContent, failed } = useGetTrendingContent();
	const { contentType } = useContentStore();
	const username = useAuthStore(state => state.user.username);
	const [imgLoading, setImgLoading] = useState(true);

	return (
		<>
			{!trendingContent ? (
			<div className='h-screen text-white relative'>
				<Navbar />
				{failed && <p role="alert">Unable to load titles. Refresh to retry.</p>}
				<div className='absolute top-0 left-0 w-full h-full bg-black/70 flex items-center justify-center -z-10 shimmer' />
			</div>
			) : (
			<div className='relative isolate min-h-[80vh] text-white'>
				<Navbar />
				{imgLoading && trendingContent.backdrop_path && (
					<div className='absolute top-0 left-0 w-full h-full bg-black/70 flex items-center justify-center shimmer -z-10' />
				)}

				{trendingContent.backdrop_path && <img
					src={"https://image.tmdb.org/t/p/w1280" + trendingContent?.backdrop_path}
					alt='Hero img'
					className='absolute top-0 left-0 w-full h-full object-cover -z-50'
					onLoad={() => setImgLoading(false)}
					onError={() => setImgLoading(false)}
				/>}

				<div className='absolute top-0 left-0 w-full h-full bg-gradient-to-r from-black via-black/60 to-black/20 -z-50' aria-hidden='true' />

				<div className='max-w-7xl mx-auto py-24 md:py-32 px-5 flex flex-col justify-center'>
					<div
						className='bg-gradient-to-b from-black via-transparent to-transparent 
					absolute w-full h-full top-0 left-0 -z-10'
					/>

					<div className='max-w-2xl'>
						<p className="eyebrow">Trending now</p>
						<h1 className='mt-4 text-4xl md:text-7xl font-bold tracking-tight text-balance break-words'>
							{trendingContent?.title || trendingContent?.name}
						</h1>
						<p className='mt-2 text-lg'>
							{trendingContent?.release_date?.split("-")[0] ||
								trendingContent?.first_air_date?.split("-")[0]}{" "}

						</p>

						<p className='mt-4 text-lg'>
							{trendingContent?.overview?.length > 200
								? trendingContent?.overview.slice(0, 200) + "..."
								: trendingContent?.overview}
						</p>
					</div>

					<div className='flex flex-wrap gap-y-3 mt-8'>
						<Link
							to={`/watch/${contentType}/${trendingContent?.id}`}
							className='bg-white text-black hover:bg-myColor-500 hover:text-white font-bold py-3 px-4 rounded-xl mr-4 flex
							 items-center'
						>
							<Play className='size-6 mr-2 fill-black' />
							Play trailer
						</Link>

						<Link
							to={`/watch/${contentType}/${trendingContent?.id}`}
							className='bg-black/60 border border-white/30 hover:bg-myColor-500 text-white py-3 px-4 rounded-xl flex items-center'
						>
							<Info className='size-6 mr-2' />
							More Info
						</Link>
					</div>
				</div>
			</div>
			)}

			<div className="flex flex-wrap gap-4 items-center justify-between px-5 md:px-20 py-6 border-y border-white/10 bg-violet-400/10">
				<h2 className="text-2xl font-bold tracking-tight break-all">Welcome back, {username}</h2>
				<Link to="/dashboard" className="text-violet-200 font-semibold hover:underline">Your dashboard &rarr;</Link>
			</div>
			<div className='flex flex-col gap-10 bg-black py-10'>
				{contentType === "movie"
					? MOVIE_CATEGORIES.map((category) => <MovieSlider key={category} category={category} />)
					: TV_CATEGORIES.map((category) => <MovieSlider key={category} category={category} />)}
			</div>
		</>
	);
};
export default HomeScreen;
