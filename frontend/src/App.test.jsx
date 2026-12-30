// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import api from "./utils/axios";
import useAuthStore from "./stores/authUser";
import { useContentStore } from "./stores/content";

vi.mock("react-player", () => ({ default: props => <span>{props["url"]}</span> }));

afterEach(() => {
	cleanup();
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
