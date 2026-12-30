// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ProfilePage from "./pages/profilePage";
import api from "./utils/axios";
import useAuthStore from "./stores/authUser";
import { preferenceNotes } from "./utils/taste";

const prefs = { likedGenres: [28], excludedGenres: [], languages: [], maxRuntimeMinutes: null };
const data = { version: 1, options: { genres: [[28, "Action"]], languages: [["hi", "Hindi"]] }, preferences: prefs };

function open() {
	useAuthStore.setState({ user: { username: "Viewer", image: "/profile1.jpg" } });
	vi.spyOn(api, "get").mockResolvedValue({ data });
	render(<MemoryRouter><ProfilePage /></MemoryRouter>);
}

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	useAuthStore.setState({ user: null });
});

test("editing moves genres between lists, saves and supports clear and undo", async () => {
	const put = vi.spyOn(api, "put").mockImplementation(async (_, body) => ({ data: { ...body, version: 2 } }));
	open();
	const action = group => within(screen.getByRole("group", { name: group })).getByRole("button", { name: "Action" });
	const runtime = await screen.findByLabelText("Maximum runtime");
	expect(action("Favorite genres").getAttribute("aria-pressed")).toBe("true");
	fireEvent.click(action("Genres to avoid"));
	expect(action("Favorite genres").getAttribute("aria-pressed")).toBe("false");
	fireEvent.click(screen.getByRole("button", { name: "Hindi" }));
	fireEvent.change(runtime, { target: { value: "95" } });
	fireEvent.click(screen.getByText("Save preferences"));
	await screen.findByText("Preferences saved");
	expect(put).toHaveBeenCalledWith("/api/v1/profile", { version: 1, preferences: {
		likedGenres: [], excludedGenres: [28], languages: ["hi"], maxRuntimeMinutes: 95,
	} });
	fireEvent.click(screen.getByText("Clear all"));
	expect(runtime.value).toBe("");
	fireEvent.click(screen.getByText("Undo edits"));
	expect(runtime.value).toBe("95");
});

test("stale saves retain the draft until explicit reload", async () => {
	vi.spyOn(api, "put").mockRejectedValue({ response: { status: 409 } });
	open();
	const runtime = await screen.findByLabelText("Maximum runtime");
	fireEvent.change(runtime, { target: { value: "120" } });
	fireEvent.click(screen.getByText("Save preferences"));
	const reload = await screen.findByText("Discard edits and reload");
	expect(runtime.value).toBe("120");
	expect(screen.getByText("Save preferences").disabled).toBe(true);
	fireEvent.click(reload);
	expect((await screen.findByLabelText("Maximum runtime")).value).toBe("");
});

test("movie notes reflect known facts and tolerate missing metadata", () => {
	const profile = { preferences: { ...prefs, excludedGenres: [27], languages: ["hi"], maxRuntimeMinutes: 120 } };
	expect(preferenceNotes({}, profile)).toEqual([]);
	expect(preferenceNotes({ runtime: 135, genres: [{ id: 27, name: "Horror" }], original_language: "hi" }, profile))
		.toEqual(["You avoid Horror", "Preferred language", "15 min over your limit"]);
	expect(preferenceNotes({ runtime: 120 }, profile)).toEqual(["Within your time limit"]);
});
