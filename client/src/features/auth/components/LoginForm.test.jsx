import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import AuthProvider from "../../../context/AuthContext";
import { MemoryRouter, Route, Routes } from "react-router";
import Login from "../../../pages/Login";
import { login } from "../../../services/authService";

vi.mock("../../../services/authService", () => ({ login: vi.fn() }));

function renderLogin() {
  return render(<AuthProvider><MemoryRouter initialEntries={["/login"]}><Routes><Route path="/login" element={<Login />} /><Route path="/dashboard" element={<div>User dashboard</div>} /><Route path="/admin/dashboard" element={<div>Admin dashboard</div>} /><Route path="/register" element={<div>Registration page</div>} /></Routes></MemoryRouter></AuthProvider>);
}

function fillValidForm() {
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: " person@example.com " } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "synthetic-password" } });
}

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });
afterEach(cleanup);

describe("Login page", () => {
  it("renders the page and persistent field labels", () => {
    renderLogin();
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeTruthy();
    expect(screen.getByLabelText("Email address")).toBeTruthy();
    expect(screen.getByLabelText("Password")).toBeTruthy();
    expect(document.title).toBe("Sign in | Bloodline");
  });

  it("validates an empty form and focuses email", async () => {
    renderLogin();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Please enter your email address.")).toBeTruthy();
    expect(screen.getByText("Please enter your password.")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText("Email address"));
    expect(login).not.toHaveBeenCalled();
  });

  it("rejects an invalid email", async () => {
    renderLogin();
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "invalid" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "some-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Enter a valid email address.")).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
  });

  it("toggles password visibility without losing its value", () => {
    renderLogin();
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "synthetic-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("Password").type).toBe("text");
    expect(screen.getByLabelText("Password").value).toBe("synthetic-password");
    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(screen.getByLabelText("Password").type).toBe("password");
  });

  it("submits with Enter, trims email, and routes the user", async () => {
    login.mockResolvedValue({ success: true, data: { accessToken: "synthetic-token", user: { role: "user" } } });
    renderLogin(); fillValidForm();
    fireEvent.submit(screen.getByRole("button", { name: "Sign in" }).closest("form"));
    await screen.findByText("User dashboard");
    expect(login).toHaveBeenCalledWith({ email: "person@example.com", password: "synthetic-password" });
    expect(localStorage.getItem("token")).toBe("synthetic-token");
  });

  it("routes an admin to the existing admin dashboard", async () => {
    login.mockResolvedValue({ success: true, data: { accessToken: "synthetic-token", user: { role: "admin" } } });
    renderLogin(); fillValidForm(); fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByText("Admin dashboard");
  });

  it("shows incorrect credentials and preserves email", async () => {
    login.mockRejectedValue({ response: { status: 401 } });
    renderLogin(); fillValidForm(); fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Incorrect email or password. Please try again.");
    expect(screen.getByLabelText("Email address").value).toBe("person@example.com");
  });

  it("shows a network error", async () => {
    login.mockRejectedValue(new Error("Network Error"));
    renderLogin(); fillValidForm(); fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Unable to connect. Check your connection and try again.")).toBeTruthy();
  });

  it.each([
    [400, "Please check your details and try again."],
    [403, "This account has been disabled. Contact support for help."],
    [429, "Too many attempts. Please wait a moment before trying again."],
    [500, "We couldn't sign you in right now. Please try again."],
  ])("shows a safe message for HTTP %i", async (status, message) => {
    login.mockRejectedValue({ response: { status, data: { message: "server detail" } } });
    renderLogin(); fillValidForm(); fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(message)).toBeTruthy();
  });

  it("shows loading and prevents duplicate requests", async () => {
    let resolve;
    login.mockReturnValue(new Promise((done) => { resolve = done; }));
    renderLogin(); fillValidForm();
    const form = screen.getByRole("button", { name: "Sign in" }).closest("form");
    fireEvent.submit(form); fireEvent.submit(form);
    expect(screen.getByRole("button", { name: "Signing in..." }).disabled).toBe(true);
    expect(login).toHaveBeenCalledTimes(1);
    resolve({ success: true, data: { accessToken: "synthetic-token", user: { role: "user" } } });
    await waitFor(() => expect(screen.getByText("User dashboard")).toBeTruthy());
  });

  it("navigates to registration", async () => {
    renderLogin(); fireEvent.click(screen.getByRole("link", { name: "Create account" }));
    expect(await screen.findByText("Registration page")).toBeTruthy();
    expect(document.title).toBe("Bloodline | Blood Management System");
  });
});
