// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import api from "./utils/axios";
import useAuthStore from "./stores/authUser";

const url = "/api/v1/rooms/ABC123";
const movie = { movieId: 7, title: "A movie", counts: { yes: 0, no: 0, skip: 0 }, choice: null };
const initial = { code: "ABC123", version: 1, status: "open", isHost: false,
	participants: [{ username: "Nora", host: true, online: true, voted: 0 }], movies: [movie], winners: [] };
let state, stream;
function open(path) {
	render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
}

beforeEach(() => {
	state = initial;
	vi.stubGlobal("EventSource", class {
		constructor() { stream = this; }
		readyState = 1;
		close = vi.fn();
	});
	vi.spyOn(api, "get").mockImplementation(async path => {
		if (path.endsWith("authCheck")) return { data: { user: { username: "Me", image: "/a" } } };
		if (path === url) return { data: state };
		return { data: { rooms: [] } };
	});
});
afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	useAuthStore.setState({ user: null, isCheckingAuth: true });
});

test("invite links prefill the code and require an explicit join", async () => {
	const post = vi.spyOn(api, "post").mockResolvedValue({ data: initial });
	open("/rooms?invite=abc123");
	expect((await screen.findByLabelText(/six-character/)).value).toBe("ABC123");
	expect(post).not.toHaveBeenCalled();
	fireEvent.click(screen.getByText("Join"));
	await screen.findByText("Build your shortlist");
	expect(post).toHaveBeenCalledWith(url + "/join");
	expect(screen.queryByText("Start voting")).toBeNull();
});

test("participants can signal readiness for the current shortlist", async () => {
	state = { ...initial, shortlistVersion: 2, participants: [{ username: "Me", self: true, ready: false }] };
	const post = vi.spyOn(api, "post").mockResolvedValue({ data: {
		...state, version: 2, participants: [{ username: "Me", self: true, ready: true }],
	} });
	open("/rooms/ABC123");
	fireEvent.click(await screen.findByText("Ready to vote"));
	await screen.findByText("Undo ready");
	expect(post).toHaveBeenCalledWith(url + "/ready", { ready: true, shortlistVersion: 2 });
});

test("live updates enable voting, ignore stale snapshots and lock final results", async () => {
	open("/rooms/ABC123");
	await screen.findByText("Build your shortlist");
	state = { ...initial, version: 2, status: "voting" };
	stream.onmessage();
	await screen.findByText("Cast your votes", {}, { timeout: 3000 });
	const post = vi.spyOn(api, "post").mockImplementation(async (_, { choice }) => ({
		data: { ...state, version: 3, movies: [{ ...movie, choice, counts: { ...movie.counts, [choice]: 1 } }] },
	}));
	fireEvent.click(screen.getByText(/yes · 0/));
	expect((await screen.findByText(/yes · 1/)).getAttribute("aria-pressed")).toBe("true");
	fireEvent.click(screen.getByText(/no · 0/));
	await screen.findByText(/no · 1/);
	expect(post).toHaveBeenLastCalledWith(url + "/vote", { choice: "no", movieId: 7 });
	const calls = api.get.mock.calls.length;
	stream.onmessage();
	await waitFor(() => expect(api.get.mock.calls.length).toBeGreaterThan(calls), { timeout: 3000 });
	expect(screen.getByText(/no · 1/)).toBeTruthy();
	state = { ...state, status: "closed", version: 4, winners: ["A movie"] };
	stream.onmessage();
	await screen.findByText("Final results", {}, { timeout: 3000 });
	expect(screen.getByText(/yes · 0/).disabled).toBe(true);
	expect(stream.close).toHaveBeenCalled();
});
