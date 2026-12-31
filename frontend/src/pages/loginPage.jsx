import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import  useAuthStore  from "../stores/authUser.js";

const LoginPage = () => {
  const { search } = useLocation();
  const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");

	const { login, isLoggingIn } = useAuthStore();

	const handleLogin = (e) => {
		e.preventDefault();
		login({ email, password });
	};
  return (
    <div className='h-screen w-full hero-bg'>
      <header className='max-w-6xl mx-auto flex items-center justify-between p-4'>
        <Link to={"/"}>
          <img src="/logo2.webp" alt='logo' className='w-56' style={{ height:"5rem"}}/>
        </Link>
      </header>

      <div className='flex justify-center items-center mt-10'>
        <div className='w-full max-w-md p-8 space-y-6 bg-black/60 rounded-lg shadow-md'>
          <h1 className='text-center text-white text-2xl font-bold mb-4'>Login</h1>
                 <form className='space-y-4' onSubmit={handleLogin}>
            <div>
              <label htmlFor='email' className='text-sm font-medium text-gray-300 block'>
                Email
              </label>
              <input
                type='email'
                className='w-full px-3 py-2 mt-1 border border-gray-700 rounded-md bg-transparent text-white focus:outline-none focus:ring'
                placeholder='you@example.com'
                id='email'
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor='password' className='text-sm font-medium text-gray-300 block'>
                Password
              </label>
              <input
                type='password'
                className='w-full px-3 py-2 mt-1 border border-gray-700 rounded-md bg-transparent text-white focus:outline-none focus:ring'
                placeholder='••••••••'
                id='password'
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button
              className='w-full py-2 bg-myColor-500 text-white font-semibold rounded-md
              hover:bg-myColor-600
            '
            disabled={isLoggingIn}
						>
							{isLoggingIn ? "Loading..." : "Login"}
						</button>
          </form>
          <div className='text-center text-gray-400'>
            Don&apos;t have an account?{" "}
            <Link to={"/signup" + search} className='text-myColor-500 hover:underline'>
              Sign Up
            </Link>
          </div>
        </div>
      </div>
    </div>
	);
};
export default LoginPage;
