import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import MovieNight from "./MovieNight";
import { ChevronRight } from "lucide-react";

function useNearbyVideo() {
	const ref = useRef(null);
	useEffect(() => {
		const video = ref.current;
		const load = () => { video.src = video.dataset.src; };
		if (!window.IntersectionObserver) {
			load();
			return;
		}
		const observer = new IntersectionObserver(([entry]) => {
			if (!entry.isIntersecting) return;
			load();
			observer.disconnect();
		}, { rootMargin: "100px" });
		observer.observe(video);
		return () => observer.disconnect();
	}, []);
	return ref;
}

const AuthScreen = () => {
	const tv = useNearbyVideo();
	const devices = useNearbyVideo();
	const [email, setEmail] = useState("");
	const navigate = useNavigate();

	const handleFormSubmit = (e) => {
		e.preventDefault();
		navigate("/signup", { state: { email } });
	};

	return (
		<div className='landing relative'>
			<div className="marquee">
			<header className='max-w-6xl mx-auto flex items-center justify-between p-5 md:py-8'>
				<img src="/logo2.webp" alt="ZenG" className="w-32 md:w-52" />
				<Link to={"/login"} className='text-white bg-myColor-500 hover:bg-myColor-600 py-2 px-5 rounded-full font-semibold text-sm'>
					Sign In
				</Link>
			</header>

			{/* hero section */}
			<div className='flex flex-col items-center justify-center text-center opening text-white mx-auto px-5'>
				<p className="eyebrow">Discover together</p>
				<h1>Watch movies, <span className="whitespace-nowrap">TV shows,</span> <em>and more</em></h1>
				<p className="night-intro">Build a watchlist with friends, vote on a movie and plan your next movie night.</p>
				<p className='text-base md:text-lg text-zinc-200 max-w-xl mb-7'>Ready to watch? Enter your email to create or login your account</p>

				<form className='flex flex-col sm:flex-row gap-3 w-full max-w-xl' onSubmit={handleFormSubmit}>
					<input
						type='email'
						aria-label="Email address" autoComplete="email" placeholder='Email address'
						className='px-5 py-4 min-w-0 flex-1 bg-black/85 border border-white/30 rounded-xl placeholder:text-zinc-300'
						value={email}
						onChange={(e) => setEmail(e.target.value)}
					/>
					<button className='bg-myColor-500 hover:bg-myColor-600 text-white px-7 py-4 rounded-xl flex gap-2 font-bold justify-center items-center'>
          Let’s Zen!
						<ChevronRight className='size-5' />
					</button>
				</form>
				<a href="#movie-night" className="night-link">Try a group vote <ChevronRight aria-hidden="true" className="size-4 rotate-90" /></a>
			</div>
			</div>

			{/* separator */}
			<div className='h-2 w-full bg-myColor-600' aria-hidden='true' />

			<MovieNight />
			<div className='h-2 w-full bg-myColor-600' aria-hidden='true' />

			{/* 1st section */}
			<div className='feature py-10 text-white'>
				<div className='flex max-w-6xl mx-auto items-center justify-center md:flex-row flex-col px-4 md:px-2'>
					{/* left side */}
					<div className='flex-1 text-center md:text-left'>
						<p className="eyebrow">Scene 01</p>
						<h2 className="text-4xl md:text-5xl font-bold tracking-tight mb-4 text-balance">Enjoy on your TV</h2>
						<p className='text-lg md:text-xl'>
							Watch on Smart TVs, Apple TV, and more.
						</p>
					</div>
					{/* right side */}
					<div className='flex-1 relative'>
						<img loading='lazy' decoding='async' src='/tv.png' alt='Tv image' className='mt-4 z-20 relative' />
						<video ref={tv} data-src="/hero-stream.mp4"
							className='absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-1/2 z-10'
							playsInline
							autoPlay={true}
							muted
							loop
						/>
					</div>
				</div>
			</div>

			{/* separator */}
			<div className='h-2 w-full bg-myColor-600' aria-hidden='true' />

			{/* 2nd section */}
			<div className='feature py-10 text-white'>
				<div className='flex max-w-6xl mx-auto items-center justify-center md:flex-row flex-col-reverse px-4 md:px-2'>
					{/* left side */}
					<div className='flex-1 relative'>
						<div className='relative'>
							<img loading='lazy' decoding='async' src='/stranger-things-lg.png' alt='Stranger Things img' className='mt-4' />

							<div
								className='flex items-center gap-2 absolute bottom-5 left-1/2 -translate-x-1/2 bg-black
              w-3/4 lg:w-1/2 h-24 border border-slate-500 rounded-md px-2
              '
							>
								<img loading='lazy' decoding='async' src='/stranger-things-sm.png' alt='image' className='h-full' />
								<div className=' flex justify-between items-center w-full'>
									<div className='flex flex-col gap-0'>
										<span className='text-md lg:text-lg font-bold'>Stranger Things</span>
										<span className='text-sm text-blue-500'>Downloading...</span>
									</div>

									<img loading='lazy' decoding='async' src='/download-icon.gif' alt='' className='h-12' />
								</div>
							</div>
						</div>
					</div>
					{/* right side */}

					<div className='flex-1 md:text-left text-center'>
						<p className="eyebrow">Scene 02</p>
						<h2 className="text-4xl md:text-5xl font-bold tracking-tight mb-4 text-balance">
							Watch your favorites tv shows
						</h2>
						<p className='text-lg md:text-xl'>
							Search your favorites shows easily.
						</p>
					</div>
				</div>
			</div>

			{/* separator */}

			<div className='h-2 w-full bg-myColor-600' aria-hidden='true' />

			{/* 3rd section */}
			<div className='feature py-10 text-white'>
				<div className='flex max-w-6xl mx-auto items-center justify-center md:flex-row flex-col px-4 md:px-2'>
					{/* left side */}
					<div className='flex-1 text-center md:text-left'>
						<p className="eyebrow">Scene 03</p>
						<h2 className="text-4xl md:text-5xl font-bold tracking-tight mb-4 text-balance">Watch everywhere</h2>
						<p className='text-lg md:text-xl'>
							Stream unlimited movies and TV shows on your phone, tablet, laptop, and TV.
						</p>
					</div>

					{/* right side */}
					<div className='flex-1 relative overflow-hidden'>
						<img loading='lazy' decoding='async' src='/device-pile.png' alt='Device image' className='mt-4 z-20 relative' />
						<video ref={devices} data-src="/video-devices.m4v"
							className='absolute top-2 left-1/2 -translate-x-1/2  h-4/6 z-10
               max-w-[63%] 
              '
							playsInline
							autoPlay={true}
							muted
							loop
						/>
					</div>
				</div>
			</div>
		<div className='h-2 w-full bg-myColor-600' aria-hidden='true' />

			{/* 4th section*/}
			<div className='feature py-10 text-white'>
  <div className='flex max-w-6xl mx-auto items-center justify-center md:flex-row flex-col px-4 md:px-2'>
    {/* left */}
    <div className='flex-1 flex justify-center items-center'>
      <img loading='lazy' decoding='async' src='/kids.png' alt='Enjoy on your TV' className='mt-4 rounded-xl' style={{ width: "70%", height: "70%" }} />
    </div>
    {/* right */}
    <div className='flex-1 text-center md:text-left'>
      <p className="eyebrow">Scene 04</p>
						<h2 className="text-4xl md:text-5xl font-bold tracking-tight mb-4 text-balance">Create profiles for kids</h2>
      <p className='text-lg md:text-xl'>
        Send kids on adventures with their favorite characters.
      </p>
    </div>
  </div>
</div>
		</div>
	);
};
export default AuthScreen;
