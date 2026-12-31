import { useState, useEffect, useRef } from "react";
import Navbar from "../components/navbar";
import { Search } from "lucide-react";
import toast from "react-hot-toast";
import axios from "../utils/axios";
import { SMALL_IMG_BASE_URL } from "../utils/constants";
import { Link } from "react-router-dom";

const SearchPage = () => {
	const [activeTab, setActiveTab] = useState("movie");
	const [searchTerm, setSearchTerm] = useState("");

	const [results, setResults] = useState([]);
	const current = useRef(null);
	useEffect(() => () => current.current?.abort(), []);

	const handleTabClick = (tab) => {
		setActiveTab(tab);
		current.current?.abort();
		setResults([]);
	};

	const handleSearch = async (e) => {
		e.preventDefault();
		current.current?.abort();
		setResults([]);
		const query = searchTerm.trim();
		if (!query) return toast.error("Enter a search term");
		const controller = new AbortController();
		current.current = controller;
		try {
			const res = await axios.post("/api/v1/search/" + activeTab, { query }, { signal: controller.signal });
			if (controller.signal.aborted) return;
			setResults(res.data.content);
			if (!res.data.content.length) toast.error("No results found");
		} catch {
			if (!controller.signal.aborted) toast.error("Search failed. Please try again.");
		}
	};

	return (
		<div className='bg-black min-h-screen text-white'>
			<Navbar />
			<div className='container mx-auto px-4 py-8'>
				<div className='flex justify-center gap-3 mb-4'>
					<button
						className={`py-2 px-4 rounded ${
							activeTab === "movie" ? "bg-myColor-500" : "bg-gray-800"
						} hover:bg-myColor-600`}
						onClick={() => handleTabClick("movie")}
					>
						Movies
					</button>
					<button
						className={`py-2 px-4 rounded ${
							activeTab === "tv" ? "bg-myColor-500" : "bg-gray-800"
						} hover:bg-myColor-600`}
						onClick={() => handleTabClick("tv")}
					>
						TV Shows
					</button>
					<button
						className={`py-2 px-4 rounded ${
							activeTab === "person" ? "bg-myColor-500" : "bg-gray-800"
						} hover:bg-myColor-600`}
						onClick={() => handleTabClick("person")}
					>
						Person
					</button>
				</div>

				<form className='flex gap-2 items-stretch mb-8 max-w-2xl mx-auto' onSubmit={handleSearch}>
					<input
						type='text' maxLength={150}
						value={searchTerm}
						aria-label="Search query"
						onChange={(e) => {
							current.current?.abort();
							setResults([]);
							setSearchTerm(e.target.value);
						}}
						placeholder={"Search for a " + activeTab}
						className='w-full p-2 rounded bg-gray-800 text-white'
					/>
					<button aria-label='Submit search' className='bg-myColor-500 hover:bg-myColor-600 text-white p-2 rounded'>
						<Search className='size-6' />
					</button>
				</form>

				<div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4'>
					{results.map((result) => {
						return (
							<div key={result.id} className='bg-gray-800 p-4 rounded'>
								{activeTab === "person" ? (
									<div className='flex flex-col items-center'>
										{result.profile_path && <img loading="lazy"
											src={SMALL_IMG_BASE_URL + result.profile_path}
											alt={result.name}
											className='max-h-96 rounded mx-auto'
										/>}
										<h2 className='mt-2 text-xl font-bold'>{result.name}</h2>
									</div>
								) : (
									<Link
										to={"/watch/" + activeTab + "/" + result.id}
									>
										{result.poster_path && <img loading="lazy"
											src={SMALL_IMG_BASE_URL + result.poster_path}
											alt={result.title || result.name}
											className='w-full h-auto rounded'
										/>}
										<h2 className='mt-2 text-xl font-bold'>{result.title || result.name}</h2>
									</Link>
								)}
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
};
export default SearchPage;
