// @vitest-environment jsdom
import toast from "react-hot-toast";
import { beforeEach, afterEach, expect, test, vi } from "vitest";
import { act, cleanup, render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import api from "./utils/axios";
import useAuthStore from "./stores/authUser";
import { useContentStore } from "./stores/content";

vi.mock("react-player", () => ({ default: props => <span>{props["url"]}</span> }));

beforeEach(() => {
	vi.stubGlobal("matchMedia", () => ({ matches: false }));
});

afterEach(() => {
	cleanup();
	toast.remove();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	useContentStore.setState({ contentType: "movie" });
	useAuthStore.setState({ user: null, isCheckingAuth: true });
});

function openPage(path) {
	vi.spyOn(api, "get").mockImplementation(async url => {
		if (url.endsWith("/authCheck")) return { data: { user: { image: "/profile1.jpg" } } };
		const first = url.includes("/tv/1/");
		const videos = first ? ["one", "two"] : ["three"];
		return { data: {
			content: url.endsWith("/history") ? [] : { name: first ? "First" : "Next", poster_path: "/a" },
			trailers: videos.map(key => ({ key, site: "YouTube", type: "Trailer" })),
			similar: first ? [{ id: 2, name: "Other", poster_path: "/b" }] : [],
		} };
	});
	render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
}

test("a direct TV link survives a fresh store and switching titles resets the trailer", async () => {
	openPage("/watch/tv/1");
	await screen.findByText("First");
	fireEvent.click(screen.getByLabelText("Next trailer"));
	await screen.findByText(/watch\?v=two/);
	fireEvent.click(screen.getByText("Other"));
	await screen.findByText(/watch\?v=three/);
	expect(api.get).toHaveBeenCalledWith("/api/v1/tv/2/details", expect.anything());
});

test("legacy links open movie details", async () => {
	openPage("/watch/5");
	await screen.findByText("Next");
	expect(api.get).toHaveBeenCalledWith("/api/v1/movie/5/details", expect.anything());
});

test("history navigation does not replace the catalog type", async () => {
	useContentStore.setState({ contentType: "tv" });
	openPage("/watch/tv/1");
	fireEvent.click(await screen.findByText("Search History"));
	await screen.findByText("No search history found");
	expect(useContentStore.getState().contentType).toBe("tv");
});

test("network errors release signup loading state", async () => {
	vi.spyOn(api, "post").mockRejectedValue(new Error("offline"));
	await useAuthStore.getState().signup({});
	expect(useAuthStore.getState().isSigningUp).toBe(false);
});

test("a delayed movie search cannot overwrite newer TV results", async () => {
	const pending = Promise.withResolvers();
	const post = vi.spyOn(api, "post").mockReturnValueOnce(pending.promise)
		.mockResolvedValueOnce({ data: { content: [{ id: 5, name: "Current TV", poster_path: "/tv" }] } });
	openPage("/search");
	const input = await screen.findByRole("textbox");
	fireEvent.change(input, { target: { value: "  A & B  " } });
	fireEvent.submit(input.form);
	expect(post).toHaveBeenCalledWith("/api/v1/search/movie", { query: "A & B" }, expect.anything());
	fireEvent.click(screen.getByRole("button", { name: "TV Shows" }));
	expect(post.mock.calls[0][2].signal.aborted).toBe(true);
	fireEvent.submit(input.form);
	const title = await screen.findByText("Current TV");
	expect(title.closest("a").getAttribute("href")).toBe("/watch/tv/5");
	await act(async () => {
		pending.resolve({ data: { content: [{ id: 9, title: "Stale", poster_path: "/old" }] } });
	});
	expect(screen.queryByText("Stale")).toBeNull();
	expect(screen.getByText("Current TV")).toBeTruthy();
});

test("an unavailable search clears previous matches and allows retry", async () => {
	const result = { data: { content: [{ id: 3, title: "A title", poster_path: "/a" }] } };
	vi.spyOn(api, "post").mockResolvedValueOnce(result).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(result);
	openPage("/search");
	const input = await screen.findByRole("textbox");
	fireEvent.change(input, { target: { value: "title" } });
	fireEvent.submit(input.form);
	await screen.findByText("A title");
	fireEvent.submit(input.form);
	await screen.findByText("Search failed. Please try again.");
	expect(screen.queryByText("A title")).toBeNull();
	fireEvent.submit(input.form);
	await screen.findByText("A title");
});

test("the public homepage renders while the session request is pending", () => {
	vi.spyOn(api, "get").mockReturnValue(new Promise(() => {}));
	render(<MemoryRouter><App /></MemoryRouter>);
	expect(screen.getByRole("link", { name: "Sign In" })).toBeTruthy();
	expect(screen.getByRole("img", { name: "ZenG" }).getAttribute("src")).toBe("/logo2.webp");
	expect(useAuthStore.getState().isCheckingAuth).toBe(true);
	expect(api.get).toHaveBeenCalledTimes(1);
	expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Watch movies, TV shows, and more");
	for (const name of ["Enjoy on your TV", "Watch your favorites tv shows", "Watch everywhere", "Create profiles for kids"]) {
		expect(screen.getByRole("heading", { level: 2, name })).toBeTruthy();
	}
	const field = screen.getByLabelText("Email address");
	fireEvent.change(field, { target: { value: "test@example.org" } });
	fireEvent.submit(field.form);
	expect(screen.getByLabelText("Email").value).toBe("test@example.org");
});

test("the landing page vote is local, supports ties and changes, and resets", () => {
	vi.spyOn(api, "get").mockReturnValue(new Promise(() => {}));
	vi.spyOn(api, "post").mockResolvedValue({});
	render(<MemoryRouter><App /></MemoryRouter>);
	expect(screen.getByText("Try a group vote").getAttribute("href")).toBe("#movie-night");
	const first = within(screen.getByRole("group", { name: "Midnight Orbit" }));
	const second = within(screen.getByRole("group", { name: "The Last Train" }));
	fireEvent.click(first.getByText("Yes"));
	expect(screen.getByText("Midnight Orbit leads with 3 yes votes.")).toBeTruthy();
	fireEvent.click(second.getByText("Yes"));
	expect(screen.getByText("Tied at 3 yes votes each.")).toBeTruthy();
	fireEvent.click(first.getByText("No"));
	expect(screen.getByText("The Last Train leads with 3 yes votes.")).toBeTruthy();
	fireEvent.click(second.getByText("Skip"));
	expect(screen.getByText("Tied at 2 yes votes each.")).toBeTruthy();
	fireEvent.click(screen.getByText("Reset"));
	expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
	expect(api.get).toHaveBeenCalledTimes(1);
	expect(api.post).not.toHaveBeenCalled();
});

test("dashboard retries a failed request and links to the member's rooms", async () => {
	vi.spyOn(api, "get")
		.mockResolvedValueOnce({ data: { user: { username: "Alex", image: "/profile1.jpg" } } })
		.mockRejectedValueOnce(new Error("offline"))
		.mockResolvedValueOnce({ data: {
			limit: 50, roomCount: 1, hosted: 1, votes: { yes: 1, no: 0, skip: 0 },
			decided: 1, backed: 1, favorites: ["Drama"], genres: [["Comedy", 1]],
			recent: [{ code: "ABC123", members: 2, status: "closed", winners: ["A film"] }],
		} });
	render(<MemoryRouter initialEntries={["/dashboard"]}><App /></MemoryRouter>);
	fireEvent.click(await screen.findByText("Retry"));
	await screen.findByText("1 of 1");
	expect(screen.getByText("Hello, Alex")).toBeTruthy();
	expect(screen.getByText("A film").closest("a").getAttribute("href")).toBe("/rooms/ABC123");
	expect(api.get).toHaveBeenLastCalledWith("/api/v1/dashboard", expect.anything());
});

test("a late session response cannot overwrite a newer login", async () => {
	const pending = Promise.withResolvers();
	vi.spyOn(api, "get").mockReturnValue(pending.promise);
	vi.spyOn(api, "post").mockResolvedValue({ data: { user: { username: "new" } } });
	const check = useAuthStore.getState().authCheck();
	await useAuthStore.getState().login({});
	pending.resolve({ data: { user: { username: "old" } } });
	await check;
	expect(useAuthStore.getState().user.username).toBe("new");
});

test("search shows titles and people without artwork and clears outdated results when editing", async () => {
	vi.spyOn(api, "post")
		.mockResolvedValueOnce({ data: { content: [{ id: 42, title: "Night Train", poster_path: null }] } })
		.mockResolvedValueOnce({ data: { content: [{ id: 12, name: "Alex", profile_path: null }] } });
	openPage("/search");
	const field = await screen.findByRole("textbox");
	fireEvent.change(field, { target: { value: "night" } });
	fireEvent.submit(field.form);
	expect((await screen.findByText("Night Train")).closest("a").getAttribute("href")).toBe("/watch/movie/42");
	fireEvent.change(field, { target: { value: "alex" } });
	expect(screen.queryByText("Night Train")).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: "Person" }));
	fireEvent.submit(field.form);
	await screen.findByText("Alex");
	expect(document.querySelector('img[src$="null"]')).toBeNull();
});

test("pending trailers do not show an empty state and missing artwork never requests a null URL", async () => {
	const pending = Promise.withResolvers();
	vi.spyOn(api, "get").mockImplementation(async url => {
		if (url.endsWith("/authCheck")) return { data: { user: { username: "Alex", image: "/profile1.jpg" } } };
		if (url.endsWith("/trailers")) return pending.promise;
		return { data: { content: { title: "Film", poster_path: null }, similar: [{ id: 3, title: "Other film", poster_path: null }] } };
	});
	render(<MemoryRouter initialEntries={["/watch/movie/42"]}><App /></MemoryRouter>);
	await screen.findByRole("heading", { name: "Film" });
	expect(screen.queryByText(/No trailers available/)).toBeNull();
	expect(document.querySelector('img[src$="null"]')).toBeNull();
	await act(async () => pending.resolve({ data: { trailers: [] } }));
	await screen.findByText(/No trailers available/);
	expect(screen.getByText("Other film").closest("a").getAttribute("href")).toBe("/watch/movie/3");
});
