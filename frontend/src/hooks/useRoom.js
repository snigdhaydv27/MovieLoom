import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/axios";
import toast from "react-hot-toast";

export const root = "/api/v1/rooms";
export const report = error => toast.error(error.response?.data?.message || "Request failed. Please retry.");

export function useRoom(code) {
	const url = root + "/" + code;
	const navigate = useNavigate();
	const [room, setRoom] = useState(null);
	const [state, setState] = useState("Connecting");
	const [busy, setBusy] = useState(false);
	const ended = room?.status === "closed";
	function accept(snapshot) {
		setRoom(old => !old || old.version <= snapshot.version ? snapshot : old);
	}

	useEffect(() => {
		if (ended) return;
		const controller = new AbortController();
		let stream, timer, queued, fetching = false;
		let lastUpdate = Date.now();
		async function refresh() {
			if (fetching) { queued = true; return; }
			fetching = true;
			try {
				const { data } = await api.get(url, { signal: controller.signal });
				if (controller.signal.aborted) return;
				lastUpdate = Date.now();
				accept(data);
				if (data.status === "closed") return;
				if (!stream && window.EventSource) {
					stream = new EventSource(api.getUri({ url: url + "/events" }), { withCredentials: true });
					stream.onopen = () => setState("Live");
					stream.onmessage = schedule;
					stream.onerror = () => {
						setState("Reconnecting");
						if (stream.readyState === 2) stream = null;
					};
				}
				if (stream?.readyState === 1) setState("Live");
				else if (!stream) setState("Polling");
			} catch (error) {
				if (controller.signal.aborted) return;
				if (error.response?.status === 404) {
					navigate("/rooms?invite=" + code.toUpperCase(), { replace: true });
				} else if ([400, 403].includes(error.response?.status)) {
					report(error);
					navigate("/rooms", { replace: true });
				} else setState("Reconnecting");
			} finally {
				fetching = false;
				if (queued && !controller.signal.aborted) { queued = false; schedule(); }
			}
		}
		function schedule() {
			if (!timer) timer = setTimeout(() => { timer = null; refresh(); }, 550);
		}
		refresh();
		const fallback = setInterval(() => {
			if (stream?.readyState !== 1 || Date.now() - lastUpdate > 25000) refresh();
		}, 5000);
		window.addEventListener("online", schedule);
		return () => {
			controller.abort();
			stream?.close();
			clearTimeout(timer);
			clearInterval(fallback);
			window.removeEventListener("online", schedule);
		};
	}, [url, ended, navigate, code]);

	async function act(action, body = {}) {
		if (busy) return;
		setBusy(true);
		try {
			const { data } = await api.post(url + "/" + action, body);
			if (action === "leave") navigate("/rooms", { replace: true });
			else accept(data);
		} catch (error) {
			report(error);
		} finally {
			setBusy(false);
		}
	}
	return { room, state, busy, act };
}
