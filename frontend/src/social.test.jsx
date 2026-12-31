// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import Social from "./pages/social";
import api from "./utils/axios";
import useAuthStore from "./stores/authUser";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	useAuthStore.setState({ user: null, isCheckingAuth: true });
});

const group = {
	id: "abc", name: "Friday films", version: 4, members: ["Alex", "Robin"], invites: [],
	owner: false, queue: [{ _id: "item", movieId: 42, title: "Night Train", addedBy: "Alex" }],
	activity: [], history: [],
};

function open() {
	useAuthStore.setState({ user: { username: "Robin", image: "/profile1.jpg" }, isCheckingAuth: false });
	const data = {
		connections: [{ id: "friend", username: "Sam", state: "received" }],
		groups: [{ id: group.id, name: group.name, unread: true, latest: "Alex added Night Train" }],
		group, invitations: [],
	};
	vi.spyOn(api, "get").mockResolvedValue({ data });
	vi.spyOn(api, "post").mockResolvedValue({ data: { success: true } });
	render(<MemoryRouter><Social /></MemoryRouter>);
	return data;
}

test("guests cannot request social data", async () => {
	vi.spyOn(api, "get").mockRejectedValue(new Error("signed out"));
	render(<MemoryRouter initialEntries={["/social"]}><App /></MemoryRouter>);
	await screen.findByRole("heading", { name: "Login" });
	expect(api.get).toHaveBeenCalledTimes(1);
});

test("members can accept a request and read group updates without owner controls", async () => {
	open();
	await screen.findByLabelText("2 notifications");
	fireEvent.click(screen.getByText("Accept"));
	await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
	expect(api.post).toHaveBeenCalledWith("/api/v1/social/friends/friend", { action: "accept" }, expect.anything());
	fireEvent.click(screen.getByText("Members"));
	expect(screen.queryByText("Delete group")).toBeNull();
	expect(screen.getByText("Leave group")).toBeTruthy();
	fireEvent.click(screen.getByText("Activity"));
	fireEvent.click(screen.getByText("Mark as read"));
	await waitFor(() => expect(api.get).toHaveBeenCalledTimes(3));
	expect(api.post).toHaveBeenLastCalledWith("/api/v1/social/groups/abc", { action: "seen", version: 4 }, expect.anything());
});

test("schedule saves a UTC instant for the selected movie and history is explicit", async () => {
	const data = open();
	fireEvent.click(await screen.findByText("Schedule"));
	const input = screen.getByLabelText(/Movie night/);
	const when = "2099-01-05T19:00";
	fireEvent.change(input, { target: { value: when } });
	vi.mocked(api.get).mockResolvedValue({ data: { ...data, group: {
		...group, version: 5, queue: [{ ...group.queue[0], scheduledFor: new Date(when).toISOString() }],
	} } });
	fireEvent.submit(input.form);
	await screen.findByText("Reschedule");
	expect(api.post).toHaveBeenCalledWith("/api/v1/social/groups/abc",
		{ action: "schedule", item: "item", time: new Date(when).toISOString(), version: 4 }, expect.anything());
	fireEvent.click(screen.getByText("History"));
	expect(screen.getByText(/Mark a movie watched/)).toBeTruthy();
});

test("losing group access clears private data and reloads the remaining groups", async () => {
	open();
	await screen.findByText("Night Train");
	vi.mocked(api.get).mockRejectedValueOnce({ response: { status: 404 } })
		.mockResolvedValueOnce({ data: { group: null, groups: [], connections: [], invitations: [] } });
	fireEvent.click(screen.getByText("Refresh"));
	await screen.findByText("Plan your first movie night");
	expect(screen.queryByText("Night Train")).toBeNull();
	expect(screen.getByRole("alert").textContent).toContain("no longer available");
	expect(api.get).toHaveBeenCalledTimes(3);
});

test("a failed initial load can be retried", async () => {
	useAuthStore.setState({ user: { username: "Robin", image: "/profile1.jpg" } });
	vi.spyOn(api, "get").mockRejectedValueOnce(new Error("offline"))
		.mockResolvedValueOnce({ data: { group: null, groups: [], connections: [], invitations: [] } });
	render(<MemoryRouter><Social /></MemoryRouter>);
	await screen.findByRole("alert");
	fireEvent.click(screen.getByText("Refresh"));
	await screen.findByText("Plan your first movie night");
});
