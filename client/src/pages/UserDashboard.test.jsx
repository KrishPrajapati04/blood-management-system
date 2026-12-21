import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { AuthContext } from "../context/useAuth";
import { getMyRequests } from "../services/requestService";
import UserDashboard from "./UserDashboard";

vi.mock("../services/requestService", () => ({ getMyRequests: vi.fn() }));
beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

const request = { _id: "one", bloodGroup: "A+", unitsRequested: 2, createdAt: "2026-12-10T10:00:00Z", status: "REJECTED" };
function renderDashboard() {
  return render(<AuthContext.Provider value={{ user: { id: "person", name: "Asha Patel", role: "user" } }}><MemoryRouter initialEntries={["/dashboard"]}><Routes><Route path="/dashboard" element={<UserDashboard />} /><Route path="/request-blood" element={<h1>Request blood page</h1>} /><Route path="/my-requests" element={<h1>My requests page</h1>} /></Routes></MemoryRouter></AuthContext.Provider>);
}
function respond(recent = [], total = 0, counts = {}) {
  getMyRequests.mockImplementation(({ status }) => Promise.resolve({
    requests: status ? [] : recent,
    pagination: { total: status ? counts[status] ?? 0 : total },
  }));
}

it("renders server totals and all statuses with recent request data", async () => {
  respond([request], 64, { PENDING: 12, APPROVED: 18, FULFILLED: 20, REJECTED: 10, CANCELLED: 4 });
  renderDashboard();
  expect(await screen.findByText("Welcome back, Asha")).toBeTruthy();
  expect(screen.getByText("64")).toBeTruthy();
  expect(screen.getByText("A+")).toBeTruthy();
  expect(screen.getByText("2")).toBeTruthy();
  expect(screen.getAllByText("Rejected").length).toBeGreaterThan(0);
  expect(getMyRequests).toHaveBeenCalledTimes(6);
  expect(getMyRequests).toHaveBeenCalledWith(expect.objectContaining({ limit: 5 }));
});

it("shows an empty state with a request action", async () => {
  respond();
  renderDashboard();
  expect(await screen.findByText("No requests yet")).toBeTruthy();
  fireEvent.click(screen.getByRole("link", { name: "Create a request" }));
  expect(screen.getByRole("heading", { name: "Request blood page" })).toBeTruthy();
});

it("shows a recoverable error and retries", async () => {
  getMyRequests.mockRejectedValueOnce(new Error("offline"));
  respond();
  getMyRequests.mockRejectedValueOnce(new Error("offline"));
  renderDashboard();
  expect(await screen.findByText(/Connection lost/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("No requests yet")).toBeTruthy();
});

it("connects the primary action and View all to existing routes", async () => {
  respond([request], 1, { REJECTED: 1 });
  renderDashboard();
  expect(await screen.findByRole("link", { name: /Request blood/ })).toHaveProperty("pathname", "/request-blood");
  fireEvent.click(screen.getByRole("link", { name: /View all/ }));
  expect(screen.getByRole("heading", { name: "My requests page" })).toBeTruthy();
});
