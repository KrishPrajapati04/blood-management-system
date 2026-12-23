import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { getStockMovements, getStocks, restockBlood, updateMinimumUnits } from "../services/stockService";
import ManageStock from "./ManageStock";

vi.mock("../services/stockService", () => ({
  getStocks: vi.fn(), getStockMovements: vi.fn(), restockBlood: vi.fn(), updateMinimumUnits: vi.fn(),
}));
beforeEach(() => {
  vi.resetAllMocks();
  getStocks.mockResolvedValue([
    { bloodGroup: "O+", units: 4, minimumUnits: 5 },
    { bloodGroup: "A+", units: 12, minimumUnits: 5 },
  ]);
  getStockMovements.mockResolvedValue({ movements: [], pagination: { total: 0, totalPages: 0, hasNextPage: false } });
});
afterEach(cleanup);

function card(group) {
  return screen.getByRole("heading", { name: group }).closest("article");
}

it("shows all eight groups and validates a restock before refreshing", async () => {
  restockBlood.mockResolvedValue({});
  render(<ManageStock />);
  expect(await screen.findByRole("heading", { name: "O+" })).toBeTruthy();
  expect(screen.getByRole("region", { name: "Blood group inventory" }).querySelectorAll("article")).toHaveLength(8);
  expect(within(card("O+")).getByText("Low Stock")).toBeTruthy();
  expect(within(card("B-")).getByText("No record")).toBeTruthy();
  fireEvent.click(within(card("O+")).getByRole("button", { name: "Restock O+" }));
  const dialog = screen.getByRole("dialog", { name: "Restock O+" });
  expect(within(dialog).getByText("4 units")).toBeTruthy();
  fireEvent.change(within(dialog).getByRole("spinbutton", { name: "Units to add" }), { target: { value: "3" } });
  expect(within(dialog).getByText("7 units")).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirm restock" }));
  await waitFor(() => expect(restockBlood).toHaveBeenCalledWith("O+", 3));
  await waitFor(() => expect(getStocks).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(getStockMovements).toHaveBeenCalledTimes(2));
  expect(screen.getByRole("status")).toHaveProperty("textContent", "O+ stock was replenished.");
});

it("blocks unchanged thresholds and saves a valid change", async () => {
  updateMinimumUnits.mockResolvedValue({});
  render(<ManageStock />);
  await screen.findByRole("heading", { name: "A+" });
  fireEvent.click(within(card("A+")).getByRole("button", { name: "Edit minimum threshold for A+" }));
  const dialog = screen.getByRole("dialog", { name: "Edit A+ threshold" });
  expect(within(dialog).getByRole("button", { name: "Save threshold" }).disabled).toBe(true);
  fireEvent.submit(within(dialog).getByRole("spinbutton").closest("form"));
  expect(updateMinimumUnits).not.toHaveBeenCalled();
  fireEvent.change(within(dialog).getByRole("spinbutton"), { target: { value: "-1" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Save threshold" }));
  expect(await within(dialog).findByText("Enter a whole number of zero or more.")).toBeTruthy();
  fireEvent.change(within(dialog).getByRole("spinbutton"), { target: { value: "0" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Save threshold" }));
  await waitFor(() => expect(updateMinimumUnits).toHaveBeenCalledWith("A+", 0));
});

it("filters and paginates movement history, with accurate balance details", async () => {
  const movement = { _id: "m1", bloodGroup: "O+", type: "RESTOCK", direction: "IN", units: 3, balanceAfter: 7, performedBy: { name: "Mira Shah" }, createdAt: "2026-12-20T10:00:00Z", note: "Emergency refill" };
  getStockMovements.mockResolvedValue({ movements: [movement], pagination: { total: 11, totalPages: 2, hasNextPage: true } });
  render(<ManageStock />);
  expect(await screen.findByText("Mira Shah")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Blood group"), { target: { value: "O+" } });
  await waitFor(() => expect(getStockMovements).toHaveBeenLastCalledWith(expect.objectContaining({ bloodGroup: "O+", page: 1 })));
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(getStockMovements).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })));
  fireEvent.click(await screen.findByRole("button", { name: "Details" }));
  const dialog = screen.getByRole("dialog", { name: "Movement details" });
  expect(within(dialog).getByText("Emergency refill")).toBeTruthy();
  expect(within(dialog).getByText("4")).toBeTruthy();
  expect(within(dialog).getByText("7")).toBeTruthy();
});

it("keeps an unsuccessful restock available for retry without duplicate writes", async () => {
  restockBlood.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({});
  render(<ManageStock />);
  await screen.findByRole("heading", { name: "O+" });
  fireEvent.click(within(card("O+")).getByRole("button", { name: "Restock O+" }));
  const dialog = screen.getByRole("dialog", { name: "Restock O+" });
  fireEvent.change(within(dialog).getByRole("spinbutton"), { target: { value: "2" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirm restock" }));
  expect(await within(dialog).findByText(/Connection lost/)).toBeTruthy();
  expect(within(dialog).getByRole("spinbutton")).toHaveProperty("value", "2");
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirm restock" }));
  await waitFor(() => expect(restockBlood).toHaveBeenCalledTimes(2));
});
