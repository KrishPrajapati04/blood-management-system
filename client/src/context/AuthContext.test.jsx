import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import App from "../App";
import AuthProvider from "./AuthContext";
import { getCurrentUser } from "../services/authService";

vi.mock("../services/authService", () => ({ getCurrentUser: vi.fn() }));
beforeEach(() => { localStorage.clear(); vi.resetAllMocks(); });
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

it.each([["admin", "Manage Stock"], ["user", "User Dashboard"]])(
  "uses the verified %s role for inventory access", async (role, heading) => {
    localStorage.setItem("role", "admin");
    getCurrentUser.mockResolvedValue({ id: "one", role });
    open("/admin/stocks");
    expect(screen.queryByText("Manage Stock")).toBeNull();
    await screen.findByRole("heading", { name: heading });
  }
);

it("restores a session and signs out", async () => {
  getCurrentUser.mockResolvedValue({ id: "one", role: "user", name: "Test Person" });
  open("/profile");
  await screen.findByText("Test Person");
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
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
  await screen.findByRole("heading", { name: "User Dashboard" });
  expect(localStorage.getItem("token")).toBe("test-session");
});
