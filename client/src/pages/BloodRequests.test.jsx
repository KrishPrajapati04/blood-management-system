import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { AuthContext } from "../context/useAuth";
import RequestBlood from "./RequestBlood";
import MyRequests from "./MyRequests";
import { cancelBloodRequest, createBloodRequest, getMyRequests } from "../services/requestService";

vi.mock("../services/requestService", () => ({ getMyRequests: vi.fn(), createBloodRequest: vi.fn(), cancelBloodRequest: vi.fn() }));
beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);
const one = { _id: "one", patientName: "Patient One", hospitalName: "City Hospital", bloodGroup: "A+", unitsRequested: 2, urgency: "URGENT", status: "PENDING", createdAt: "2026-12-10", neededBy: "2026-12-30" };
const result = (requests = [one]) => ({ requests, pagination: { total: requests.length, totalPages: 1, hasNextPage: false } });
function open(path) {
  return render(<AuthContext.Provider value={{ user: { id: "person", name: "Test Person", role: "user" } }}><MemoryRouter initialEntries={[path]}><Routes><Route path="/request-blood" element={<RequestBlood />} /><Route path="/my-requests" element={<MyRequests />} /></Routes></MemoryRouter></AuthContext.Provider>);
}

it("validates and submits only supported request fields", async () => {
  getMyRequests.mockResolvedValue(result());
  createBloodRequest.mockResolvedValue(one);
  open("/request-blood");
  fireEvent.click(screen.getByRole("button", { name: /Submit request/ }));
  expect(await screen.findByText(/Enter a patient name/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Patient name"), { target: { value: "Patient One" } });
  fireEvent.change(screen.getByLabelText("Blood group"), { target: { value: "A+" } });
  fireEvent.change(screen.getByLabelText("Units needed"), { target: { value: "2" } });
  fireEvent.change(screen.getByLabelText("Hospital name"), { target: { value: "City Hospital" } });
  const future = new Date();
  future.setDate(future.getDate() + 2);
  const date = [future.getFullYear(), String(future.getMonth() + 1).padStart(2, "0"), String(future.getDate()).padStart(2, "0")].join("-");
  fireEvent.change(screen.getByLabelText("Needed by"), { target: { value: date } });
  fireEvent.click(screen.getByRole("button", { name: /Submit request/ }));
  await screen.findByRole("status", { name: undefined });
  expect(createBloodRequest).toHaveBeenCalledWith({ patientName: "Patient One", bloodGroup: "A+", unitsRequested: 2, urgency: "NORMAL", hospitalName: "City Hospital", neededBy: date });
});

it("uses the API status filter and searches the current page", async () => {
  getMyRequests.mockResolvedValue(result());
  open("/my-requests");
  await screen.findByRole("button", { name: "View details" });
  fireEvent.change(screen.getByLabelText("Status"), { target: { value: "PENDING" } });
  await waitFor(() => expect(getMyRequests).toHaveBeenLastCalledWith(expect.objectContaining({ status: "PENDING", page: 1 })));
  fireEvent.change(screen.getByLabelText("Search this page"), { target: { value: "missing" } });
  expect(screen.getByText("No matches on this page")).toBeTruthy();
});

it("confirms cancellation and refreshes requests", async () => {
  getMyRequests.mockResolvedValue(result());
  cancelBloodRequest.mockResolvedValue({ ...one, status: "CANCELLED" });
  open("/my-requests");
  fireEvent.click(await screen.findByRole("button", { name: "View details" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel request" }));
  expect(cancelBloodRequest).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Confirm cancellation" }));
  await waitFor(() => expect(cancelBloodRequest).toHaveBeenCalledWith("one"));
  await waitFor(() => expect(getMyRequests).toHaveBeenCalledTimes(2));
});

it("shows a rejection reason and an older-record fallback in request details", async () => {
  const rejected = { ...one, status: "REJECTED", rejectionReason: "A longer reason that should wrap safely inside the drawer." };
  getMyRequests.mockResolvedValue(result([rejected]));
  open("/my-requests");
  fireEvent.click(await screen.findByRole("button", { name: "View details" }));
  expect(screen.getByRole("heading", { name: "Reason for rejection" })).toBeTruthy();
  expect(screen.getByText(rejected.rejectionReason)).toBeTruthy();
  expect(screen.getByText("Visible to the requester")).toBeTruthy();
});

it("shows the older-record fallback when a rejected request has no reason", async () => {
  getMyRequests.mockResolvedValue(result([{ ...one, status: "REJECTED" }]));
  open("/my-requests");
  fireEvent.click(await screen.findByRole("button", { name: "View details" }));
  expect(screen.getByText("No rejection reason was recorded.")).toBeTruthy();
});

it("shows a retryable loading error", async () => {
  getMyRequests.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(result([]));
  open("/my-requests");
  expect(await screen.findByText(/Connection lost/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("No requests found")).toBeTruthy();
});

it("keeps the form available after a failed write", async () => {
  createBloodRequest.mockRejectedValue({ response: { status: 500 } });
  open("/request-blood");
  fireEvent.change(screen.getByLabelText("Patient name"), { target: { value: "Patient One" } });
  fireEvent.change(screen.getByLabelText("Blood group"), { target: { value: "A+" } });
  fireEvent.change(screen.getByLabelText("Units needed"), { target: { value: "2" } });
  fireEvent.change(screen.getByLabelText("Hospital name"), { target: { value: "City Hospital" } });
  const future = new Date(); future.setDate(future.getDate() + 2);
  const date = [future.getFullYear(), String(future.getMonth() + 1).padStart(2, "0"), String(future.getDate()).padStart(2, "0")].join("-");
  fireEvent.change(screen.getByLabelText("Needed by"), { target: { value: date } });
  fireEvent.click(screen.getByRole("button", { name: /Submit request/ }));
  expect(await screen.findByText(/could not be submitted/)).toBeTruthy();
  expect(createBloodRequest).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText("Patient name").value).toBe("Patient One");
});
