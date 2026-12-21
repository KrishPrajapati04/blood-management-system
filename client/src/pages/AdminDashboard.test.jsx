import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { AuthContext } from "../context/useAuth";
import { getAdminSummary, getRecentPendingRequests } from "../services/dashboardService";
import AdminDashboard from "./AdminDashboard";

vi.mock("../services/dashboardService", () => ({ getAdminSummary: vi.fn(), getRecentPendingRequests: vi.fn() }));
beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

const stock = [
  { bloodGroup: "A+", units: 18, minimumUnits: 5 },
  { bloodGroup: "A-", units: 3, minimumUnits: 5 },
  { bloodGroup: "B+", units: 12, minimumUnits: 5 },
  { bloodGroup: "B-", units: 0, minimumUnits: 5 },
  { bloodGroup: "AB+", units: 8, minimumUnits: 5 },
  { bloodGroup: "AB-", units: 7, minimumUnits: 5 },
  { bloodGroup: "O+", units: 15, minimumUnits: 5 },
  { bloodGroup: "O-", units: 6, minimumUnits: 5 },
];
const summary = {
  stock: { totalUnits: 69, lowStockGroups: 1, outOfStockGroups: 1, bloodGroups: stock },
  requests: { totalRequests: 80, pendingRequests: 20, approvedRequests: 10, fulfilledRequests: 30, rejectedRequests: 12, cancelledRequests: 8, urgentPendingRequests: 7 },
};
const pending = [{ _id: "one", patientName: "Asha Patient", bloodGroup: "A-", unitsRequested: 2, urgency: "URGENT", createdAt: "2026-12-10" }];
function open() {
  return render(<AuthContext.Provider value={{ user: { id: "admin", name: "Mira Shah", role: "admin" } }}><MemoryRouter initialEntries={["/admin/dashboard"]}><Routes><Route path="/admin/dashboard" element={<AdminDashboard />} /><Route path="/admin/stocks" element={<h1>Inventory page</h1>} /><Route path="/admin/requests" element={<h1>Requests page</h1>} /></Routes></MemoryRouter></AuthContext.Provider>);
}

it("uses global API totals, all eight stock groups, thresholds and recent pending requests", async () => {
  getAdminSummary.mockResolvedValue(summary);
  getRecentPendingRequests.mockResolvedValue(pending);
  open();
  expect(await screen.findByText("Good to see you, Mira")).toBeTruthy();
  const cards = screen.getByRole("region", { name: "Operational summary" });
  expect(within(cards).getByText("69")).toBeTruthy();
  expect(within(cards).getByText("20")).toBeTruthy();
  expect(within(cards).getByText("30")).toBeTruthy();
  expect(within(cards).getByText("1")).toBeTruthy();
  expect(screen.getAllByRole("img", { name: /minimum/ })).toHaveLength(8);
  expect(screen.getByText("A- running low")).toBeTruthy();
  expect(screen.getByText("B- out of stock")).toBeTruthy();
  expect(screen.getByText("Asha Patient")).toBeTruthy();
  expect(screen.getByText("7 urgent pending overall")).toBeTruthy();
  expect(getAdminSummary).toHaveBeenCalledTimes(1);
  expect(getRecentPendingRequests).toHaveBeenCalledTimes(1);
});

it("shows meaningful empty states and links to management pages", async () => {
  getAdminSummary.mockResolvedValue({ stock: { totalUnits: 0, lowStockGroups: 0, outOfStockGroups: 0, bloodGroups: stock.map(item => ({ ...item, units: 6 })) }, requests: { totalRequests: 0, pendingRequests: 0, approvedRequests: 0, fulfilledRequests: 0, rejectedRequests: 0, cancelledRequests: 0, urgentPendingRequests: 0 } });
  getRecentPendingRequests.mockResolvedValue([]);
  open();
  expect(await screen.findByText("No pending requests")).toBeTruthy();
  expect(screen.getByText("No requests yet. Status distribution will appear here.")).toBeTruthy();
  expect(screen.getByText("Stock levels look healthy")).toBeTruthy();
  expect(screen.getByRole("link", { name: /View inventory/ })).toHaveProperty("pathname", "/admin/stocks");
  fireEvent.click(screen.getByRole("link", { name: /Manage requests/ }));
  expect(screen.getByRole("heading", { name: "Requests page" })).toBeTruthy();
});

it("offers a retry after an API failure", async () => {
  getAdminSummary.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(summary);
  getRecentPendingRequests.mockResolvedValue(pending);
  open();
  expect(await screen.findByText(/Connection lost/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Good to see you, Mira")).toBeTruthy();
  expect(await screen.findByText("Asha Patient")).toBeTruthy();
});
