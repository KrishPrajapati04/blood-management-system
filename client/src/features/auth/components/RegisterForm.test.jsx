import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import AuthProvider from "../../../context/AuthContext";
import { MemoryRouter, Route, Routes } from "react-router";
import Register from "../../../pages/Register";
import Login from "../../../pages/Login";
import { register } from "../../../services/authService";

vi.mock("../../../services/authService", () => ({ register: vi.fn(), login: vi.fn() }));

function renderRegister() {
  return render(<AuthProvider><MemoryRouter initialEntries={["/register"]}><Routes><Route path="/register" element={<Register />} /><Route path="/login" element={<Login />} /></Routes></MemoryRouter></AuthProvider>);
}

function fillValidForm() {
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: " Test Person " } });
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "PERSON@example.com" } });
  fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "+91 9876543210" } });
  fireEvent.change(screen.getByLabelText("Blood group"), { target: { value: "O+" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "synthetic-password" } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "synthetic-password" } });
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("Registration page", () => {
  it("renders every supported field and validates required values", async () => {
    renderRegister();
    expect(document.title).toBe("Create account | Bloodline");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Please enter your full name.")).toBeTruthy();
    expect(screen.getByText("Please enter your email address.")).toBeTruthy();
    expect(screen.getByText("Please enter your phone number.")).toBeTruthy();
    expect(screen.getByText("Please select your blood group.")).toBeTruthy();
    expect(screen.getByText("Please enter a password.")).toBeTruthy();
    expect(screen.getByText("Please confirm your password.")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText("Full name"));
    expect(register).not.toHaveBeenCalled();
  });

  it("rejects a mismatched confirmation password", async () => {
    renderRegister(); fillValidForm();
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "different-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Passwords do not match.")).toBeTruthy();
    expect(register).not.toHaveBeenCalled();
  });

  it("sends only backend fields and shows sign-in feedback after success", async () => {
    register.mockResolvedValue({ success: true, data: { user: { id: "synthetic-id", role: "user" } } });
    renderRegister(); fillValidForm();
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("status")).toHaveProperty("textContent", "Account created. Sign in to continue.");
    expect(register).toHaveBeenCalledWith({ name: "Test Person", email: "person@example.com", phone: "+91 9876543210", bloodGroup: "O+", password: "synthetic-password" });
    await waitFor(() => expect(document.title).toBe("Sign in | Bloodline"));
  });

  it("shows duplicate email beside the field", async () => {
    register.mockRejectedValue({ response: { status: 409 } });
    renderRegister(); fillValidForm();
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("An account with this email already exists.")).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Email address")));
  });

  it("keeps one request pending and blocks duplicate submissions", async () => {
    let resolve;
    register.mockReturnValue(new Promise((done) => { resolve = done; }));
    renderRegister(); fillValidForm();
    const form = screen.getByRole("button", { name: "Create account" }).closest("form");
    fireEvent.submit(form); fireEvent.submit(form);
    expect(register).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Creating account..." }).disabled).toBe(true);
    resolve({ success: true, data: { user: { id: "synthetic-id", role: "user" } } });
    await waitFor(() => expect(screen.getByRole("status")).toBeTruthy());
  });

  it("navigates back to sign-in", async () => {
    renderRegister();
    fireEvent.click(screen.getByRole("link", { name: "Sign in" }));
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeTruthy();
  });
});
