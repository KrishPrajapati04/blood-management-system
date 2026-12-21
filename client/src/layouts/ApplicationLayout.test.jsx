import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import App from "../App";
import AuthProvider from "../context/AuthContext";
import { getCurrentUser } from "../services/authService";

vi.mock("../services/authService", () => ({ getCurrentUser: vi.fn() }));
beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); });
afterEach(cleanup);

function open(role = "user") {
  localStorage.setItem("token", "synthetic-token");
  getCurrentUser.mockResolvedValue({ id: "one", name: "Test Person", email: "person@example.com", role });
  render(<MemoryRouter initialEntries={[role === "admin" ? "/admin/dashboard" : "/dashboard"]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
}

it("shows user navigation without inventory or admin links", async () => {
  open();
  const nav = await screen.findByRole("navigation", { name: "Primary" });
  expect(within(nav).getByRole("link", { name: "Request blood" })).toBeTruthy();
  expect(within(nav).getByRole("link", { name: "My requests" })).toBeTruthy();
  expect(within(nav).queryByRole("link", { name: "Blood inventory" })).toBeNull();
});

it("shows admin navigation without user request links", async () => {
  open("admin");
  const nav = await screen.findByRole("navigation", { name: "Primary" });
  expect(within(nav).getByRole("link", { name: "Blood inventory" })).toBeTruthy();
  expect(within(nav).getByRole("link", { name: "Manage users" })).toBeTruthy();
  expect(within(nav).queryByRole("link", { name: "Request blood" })).toBeNull();
});

it("collapses and expands the sidebar", async () => {
  open();
  fireEvent.click(await screen.findByRole("button", { name: "Collapse sidebar" }));
  expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
  expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeTruthy();
});

it("opens and closes the mobile menu with Escape", async () => {
  open();
  const menu = await screen.findByRole("button", { name: "Open menu" });
  fireEvent.click(menu);
  expect(screen.getByRole("button", { name: "Close menu" })).toBeTruthy();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(document.activeElement).toBe(menu);
});

it("navigates to profile from the account menu", async () => {
  open();
  fireEvent.click(await screen.findByRole("button", { name: "Account menu" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Profile" }));
  expect(await screen.findByRole("heading", { name: "Profile" })).toBeTruthy();
});

it("signs out from the account menu", async () => {
  open();
  fireEvent.click(await screen.findByRole("button", { name: "Account menu" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeTruthy();
  expect(localStorage.getItem("token")).toBeNull();
});
