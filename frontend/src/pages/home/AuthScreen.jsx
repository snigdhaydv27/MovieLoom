import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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
		<div className='hero-bg relative'>
			{/* Navbar */}
			<header className='max-w-6xl mx-auto flex items-center justify-between p-4 pb-10'>
				<img src='/logo2.webp' alt='MovieLoom Logo' className='w-32 md:w-52' />
				<Link to={"/login"} className='text-white bg-myColor-500 py-1 px-2 rounded-md'>
					Sign In
				</Link>
			</header>

			{/* hero section */}
			<div className='flex flex-col items-center justify-center text-center py-40 text-white max-w-6xl mx-auto'>
				<h1 className='text-4xl md:text-6xl font-bold mb-4'>Watch movies, TV shows, and more</h1>
				<p className='text-lg mb-4'>Ready to watch? Enter your email to create or login your account</p>

				<form className='flex flex-col md:flex-row gap-4 w-1/2' onSubmit={handleFormSubmit}>
					<input
						type='email'
						placeholder='Email address'
						className='p-2 rounded flex-1 bg-black/80 border border-gray-700 rounded-lg'
						value={email}
						onChange={(e) => setEmail(e.target.value)}
					/>
					<button className='bg-myColor-500 text-xl lg:text-2xl px-2 lg:px-6 py-1 md:py-2 rounded-lg flex justify-center items-center'>
          Let’s Zen!
						<ChevronRight className='size-8 md:size-10' />
					</button>
				</form>
			</div>

			{/* separator */}
			<div className='h-2 w-full bg-myColor-600' aria-hidden='true' />

			{/* 1st section */}
			<div className='py-10 bg-black text-white'>
				<div className='flex max-w-6xl mx-auto items-center justify-center md:flex-row flex-col px-4 md:px-2'>
					{/* left side */}
					<div className='flex-1 text-center md:text-left'>
						<h2 className='text-4xl md:text-5xl font-extrabold mb-4'>Enjoy on your TV</h2>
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
			<div className='py-10 bg-black text-white'>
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
						<h2 className='text-4xl md:text-5xl font-extrabold mb-4 text-balance'>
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
			<div className='py-10 bg-black text-white'>
				<div className='flex max-w-6xl mx-auto items-center justify-center md:flex-row flex-col px-4 md:px-2'>
					{/* left side */}
					<div className='flex-1 text-center md:text-left'>
						<h2 className='text-4xl md:text-5xl font-extrabold mb-4'>Watch everywhere</h2>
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
			<div className='py-10 bg-black text-white'>
  <div className='flex max-w-6xl mx-auto items-center justify-center md:flex-row flex-col px-4 md:px-2'>
    {/* left */}
    <div className='flex-1 flex justify-center items-center'>
      <img loading='lazy' decoding='async' src='/kids.png' alt='Enjoy on your TV' className='mt-4 rounded-xl' style={{ width: "70%", height: "70%" }} />
    </div>
    {/* right */}
    <div className='flex-1 text-center md:text-left'>
      <h2 className='text-4xl md:text-5xl font-extrabold mb-4'>Create profiles for kids</h2>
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
