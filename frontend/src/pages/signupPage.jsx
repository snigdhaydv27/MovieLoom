import Brand from "../components/Brand";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import  useAuthStore  from "../stores/authUser.js";


const SignupPage = () => {
	const { state, search } = useLocation();
	const emailValue = state?.email;

	const [email, setEmail] = useState(emailValue || "");
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");

	const { signup, isSigningUp } = useAuthStore();

	const handleSignUp = (e) => {
		e.preventDefault();
		signup({ email, username, password });
	};
  return (
    <div className='min-h-screen w-full hero-bg pb-16'>
			<header className='max-w-6xl mx-auto flex items-center justify-between p-4'>
				<Link to={"/"}>
					<Brand />
				</Link>
			</header>

			<div className='flex justify-center items-center'>
				<div className='w-full max-w-md p-8 space-y-6 bg-zinc-950/95 border border-white/15 rounded-2xl shadow-xl'>
					<h1 className='text-center text-white text-2xl font-bold mb-4'>Sign Up</h1>
                 <form className='space-y-4' onSubmit={handleSignUp}>
						<div>
							<label htmlFor='email' className='text-sm font-medium text-gray-300 block'>
								Email
							</label>
							<input
								type='email'
								className='w-full px-3 py-2 mt-1 border border-gray-700 rounded-md bg-transparent text-white focus:outline-none focus:ring'
								placeholder='you@example.com'
								id='email' autoComplete='email' required
								value={email}
								onChange={(e) => setEmail(e.target.value)}
							/>
						</div>

						<div>
							<label htmlFor='username' className='text-sm font-medium text-gray-300 block'>
								Username
							</label>
							<input
								type='text'
								className='w-full px-3 py-2 mt-1 border border-gray-700 rounded-md bg-transparent text-white focus:outline-none focus:ring'
								placeholder='johndoe'
								id='username' autoComplete='username' minLength={3} maxLength={40} required
								value={username}
								onChange={(e) => setUsername(e.target.value)}
							/>
						</div>

						<div>
							<label htmlFor='password' className='text-sm font-medium text-gray-300 block'>
								Password (12+ characters, up to 72 bytes)
							</label>
							<input
								type='password' minLength={12} required
								className='w-full px-3 py-2 mt-1 border border-gray-700 rounded-md bg-transparent text-white focus:outline-none focus:ring'
								placeholder='••••••••'
								id='password' autoComplete='new-password'
								value={password}
								onChange={(e) => setPassword(e.target.value)}
							/>
						</div>

						<button
							className='w-full py-2 bg-myColor-500 text-white font-semibold rounded-md
							hover:bg-myColor-600
						'
							disabled={isSigningUp}
						>
							{isSigningUp ? "Loading..." : "Sign Up"}
						</button>
					</form>
					<div className='text-center text-gray-400'>
						Already a member?{" "}
						<Link to={"/login" + search} className='text-violet-300 hover:underline'>
							Sign in
						</Link>
					</div>
				</div>
			</div>
		</div>
	);
};

export default SignupPage
