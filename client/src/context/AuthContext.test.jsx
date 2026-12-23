import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import App from "../App";
import AuthProvider from "./AuthContext";
import { getCurrentUser } from "../services/authService";
import { getStockMovements, getStocks } from "../services/stockService";

vi.mock("../services/authService", () => ({ getCurrentUser: vi.fn() }));
vi.mock("../services/stockService", () => ({ getStocks: vi.fn(), getStockMovements: vi.fn(), restockBlood: vi.fn(), updateMinimumUnits: vi.fn() }));
beforeEach(() => {
  localStorage.clear(); vi.resetAllMocks();
  getStocks.mockResolvedValue([]);
  getStockMovements.mockResolvedValue({ movements: [], pagination: { total: 0, totalPages: 0, hasNextPage: false } });
});
afterEach(cleanup);

function open(path, token = "test-session") {
  if (token) localStorage.setItem("token", token);
  render(<MemoryRouter initialEntries={[path]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
}

it("redirects a guest to sign in", async () => {
  open("/profile", null);
  await screen.findByRole("heading", { name: "Welcome back" });
  expect(getCurrentUser).not.toHaveBeenCalled();
});

it.each([["admin", "Blood inventory"], ["user", "Welcome back, there"]])(
  "uses the verified %s role for inventory access", async (role, heading) => {
    localStorage.setItem("role", "admin");
    getCurrentUser.mockResolvedValue({ id: "one", role });
    open("/admin/stocks");
    expect(screen.queryByRole("heading", { name: "Blood inventory" })).toBeNull();
    await screen.findByRole("heading", { name: heading });
    if (role === "admin") expect(getStocks).toHaveBeenCalledTimes(1);
    else expect(getStocks).not.toHaveBeenCalled();
  }
);

it("restores a session and signs out", async () => {
  getCurrentUser.mockResolvedValue({ id: "one", role: "user", name: "Test Person" });
  open("/profile");
  fireEvent.click(await screen.findByRole("button", { name: "Account menu" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
  await screen.findByRole("heading", { name: "Welcome back" });
  expect(localStorage.getItem("token")).toBeNull();
});

it("clears an expired session", async () => {
  getCurrentUser.mockRejectedValue({ response: { status: 401 } });
  open("/admin/users");
  await screen.findByRole("heading", { name: "Welcome back" });
  expect(localStorage.getItem("token")).toBeNull();
});

it("retains the token and retries a temporary outage", async () => {
  getCurrentUser.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ id: "one", role: "user" });
  open("/dashboard");
  fireEvent.click(await screen.findByText("Try again"));
  await screen.findByRole("heading", { name: "Welcome back, there" });
  expect(localStorage.getItem("token")).toBe("test-session");
});


