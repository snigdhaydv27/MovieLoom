import axios from "../utils/axios";
import { useEffect, useState } from "react";
import Navbar from "../components/navbar";
import { SMALL_IMG_BASE_URL } from "../utils/constants";
import { Trash } from "lucide-react";
import toast from "react-hot-toast";

function formatDate(dateString) {

	const date = new Date(dateString);

	const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

	const month = monthNames[date.getUTCMonth()];
	const day = date.getUTCDate();
	const year = date.getUTCFullYear();


	return `${month} ${day}, ${year}`;
}

const SearchHistoryPage = () => {
	const [searchHistory, setSearchHistory] = useState(null);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		const getSearchHistory = async () => {
			try {
				const res = await axios.get(`/api/v1/search/history`);
				setSearchHistory(res.data.content);
			} catch {
				setFailed(true);
			}
		};
		getSearchHistory();
	}, []);

	const handleDelete = async (entry) => {
		try {
			await axios.delete(`/api/v1/search/history/${entry.eventId}`);
			setSearchHistory(previous => previous.filter((item) => item.eventId !== entry.eventId));
		} catch {
			toast.error("Failed to delete search item");
		}
	};

	if (!searchHistory?.length) {
		return (
			<div className='bg-black min-h-screen text-white'>
				<Navbar />
				<div className='max-w-6xl mx-auto px-4 py-8'>
					<h1 className='text-3xl font-bold mb-8'>Search History</h1>
					<div className='flex justify-center items-center h-96'>
						<p className='text-xl'>{failed ? "Could not load history. Refresh to retry." : searchHistory ? "No search history found" : "Loading history..."}</p>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className='bg-black text-white min-h-screen'>
			<Navbar />

			<div className='max-w-6xl mx-auto px-4 py-8'>
				<h1 className='text-3xl font-bold mb-8'>Search History</h1>
				<div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3  gap-4'>
					{searchHistory?.map((entry) => (
						<div key={entry.eventId} className='bg-gray-800 p-4 rounded flex items-start gap-2 min-w-0'>
							{entry.image && <img
								src={SMALL_IMG_BASE_URL + entry.image}
								alt='History image'
								className='size-10 sm:size-16 rounded-full object-cover shrink-0'
							/>}
							<div className='flex flex-col min-w-0 break-words'>
								<span className='text-white text-lg'>{entry.title}</span>
								<span className='text-gray-400 text-sm'>{formatDate(entry.createdAt)}</span>
							</div>

							<span
								className={`py-1 px-3 min-w-20 text-center rounded-full text-sm  ml-auto ${
									entry.searchType === "movie"
										? "bg-myColor-600"
										: entry.searchType === "tv"
										? "bg-blue-800"
										: "bg-yellow-600"
								}`}
							>
								{entry.searchType[0].toUpperCase() + entry.searchType.slice(1)}
							</span>
							<button type="button" aria-label={"Delete " + entry.title + " from search history"}
								className="p-2 shrink-0 hover:text-violet-300" onClick={() => handleDelete(entry)}>
								<Trash className="size-5" aria-hidden="true" />
							</button>
						</div>
					))}
				</div>
			</div>
		</div>
	);
};
export default SearchHistoryPage;
