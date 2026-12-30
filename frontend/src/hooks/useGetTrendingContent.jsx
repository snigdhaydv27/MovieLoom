import { useEffect, useState } from "react";
import { useContentStore } from "../stores/content";
import axios from "../utils/axios";

const useGetTrendingContent = () => {
	const [trendingContent, setTrendingContent] = useState(null);
	const { contentType } = useContentStore();

	const [failed, setFailed] = useState(false);
	useEffect(() => {
		const controller = new AbortController();
		axios.get("/api/v1/" + contentType + "/trending", { signal: controller.signal })
			.then(res => setTrendingContent(res.data.content))
			.catch(() => { if (!controller.signal.aborted) setFailed(true); });
		return () => controller.abort();
	}, [contentType]);

	return { trendingContent, failed };
};
export default useGetTrendingContent;
