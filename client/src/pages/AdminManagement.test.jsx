import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AuthContext } from "../context/useAuth";
import ManageRequests from "./ManageRequests";
import ManageUsers from "./ManageUsers";
import { approveBloodRequest, fulfillBloodRequest, getAdminRequests, rejectBloodRequest } from "../services/requestService";
import { getStocks } from "../services/stockService";
import { getAdminUsers, updateAccountStatus } from "../services/userService";

vi.mock("../services/requestService", () => ({
  getAdminRequests: vi.fn(), approveBloodRequest: vi.fn(), rejectBloodRequest: vi.fn(), fulfillBloodRequest: vi.fn(),
}));
vi.mock("../services/stockService", () => ({ getStocks: vi.fn() }));
vi.mock("../services/userService", () => ({ getAdminUsers: vi.fn(), updateAccountStatus: vi.fn() }));
beforeEach(() => {
  vi.resetAllMocks();
  getStocks.mockResolvedValue([{ bloodGroup: "O+", units: 2, minimumUnits: 5 }]);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const request = { _id: "request-one", requester: { name: "Asha Rao", email: "asha@example.com" }, patientName: "Patient One", hospitalName: "City Hospital", bloodGroup: "O+", unitsRequested: 3, urgency: "URGENT", status: "PENDING", neededBy: "2026-12-30", createdAt: "2026-12-20" };
const requests = (rows = [request]) => ({ requests: rows, pagination: { total: rows.length, totalPages: 1, hasNextPage: false } });
const person = { id: "person-one", name: "Asha Rao", email: "asha@example.com", phone: "1234567890", bloodGroup: "O+", role: "user", isActive: true, createdAt: "2026-12-01" };
const users = (rows = [person]) => ({ users: rows, pagination: { total: rows.length, totalPages: 1, hasNextPage: false } });
const openRequests = () => render(<ManageRequests />);
const openUsers = () => render(<AuthContext.Provider value={{ user: { id: "admin-one", role: "admin" } }}><ManageUsers /></AuthContext.Provider>);

it("approves a pending request only after confirmation and refreshes server data", async () => {
  getAdminRequests.mockResolvedValue(requests());
  approveBloodRequest.mockResolvedValue({ ...request, status: "APPROVED" });
  openRequests();
  fireEvent.click(await screen.findByRole("button", { name: "View details" }));
  expect(screen.getByText("2")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Approve" }));
  expect(approveBloodRequest).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole("alertdialog", { name: "Approve request" })).getByRole("button", { name: "Confirm approve" }));
  await waitFor(() => expect(approveBloodRequest).toHaveBeenCalledWith("request-one"));
  await waitFor(() => expect(getAdminRequests).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(getStocks).toHaveBeenCalledTimes(2));
  expect(screen.getByRole("status")).toHaveProperty("textContent", "Request approved successfully.");
});

it("keeps request controls outside the details scroller and restores background scrolling", async () => {
  getAdminRequests.mockResolvedValue(requests());
  vi.stubGlobal("scrollY", 120);
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  document.body.style.position = "relative";
  document.body.style.overflow = "auto";
  openRequests();
  const trigger = await screen.findByRole("button", { name: "View details" });
  fireEvent.click(trigger);
  const drawer = screen.getByRole("dialog", { name: "Request details" });
  expect(drawer.parentElement).toBe(document.body);
  expect(drawer.children).toHaveLength(3);
  expect(within(drawer.lastElementChild).getByRole("button", { name: "Approve" })).toBeTruthy();
  expect(within(drawer.children[1]).queryByRole("button", { name: "Approve" })).toBeNull();
  expect(document.body.style.position).toBe("fixed");
  expect(document.body.style.top).toBe("-120px");
  expect(document.body.style.overflow).toBe("hidden");
  fireEvent.click(screen.getByRole("button", { name: "Approve" }));
  expect(screen.getByRole("alertdialog", { name: "Approve request" }).parentElement).toBe(document.body);
  expect(document.body.style.position).toBe("fixed");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.getByRole("dialog", { name: "Request details" })).toBeTruthy();
  window.scrollY = 0;
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog", { name: "Request details" })).toBeNull();
  expect(document.body.style.position).toBe("relative");
  expect(document.body.style.overflow).toBe("auto");
  expect(scrollTo).toHaveBeenCalledWith(0, 120);
  document.body.removeAttribute("style");
});

it("requires a rejection reason and sends only the backend field", async () => {
  getAdminRequests.mockResolvedValue(requests());
  rejectBloodRequest.mockResolvedValue({ ...request, status: "REJECTED" });
  openRequests();
  fireEvent.click(await screen.findByRole("button", { name: "View details" }));
  fireEvent.click(screen.getByRole("button", { name: "Reject" }));
  const dialog = screen.getByRole("alertdialog", { name: "Reject request" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirm reject" }));
  expect(await within(dialog).findByText(/between 3 and 500/)).toBeTruthy();
  expect(rejectBloodRequest).not.toHaveBeenCalled();
  fireEvent.change(within(dialog).getByRole("textbox", { name: "Rejection reason" }), { target: { value: "  No matching stock  " } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirm reject" }));
  await waitFor(() => expect(rejectBloodRequest).toHaveBeenCalledWith("request-one", "No matching stock"));
});

it("disables fulfillment when known inventory is insufficient", async () => {
  getAdminRequests.mockResolvedValue(requests([{ ...request, status: "APPROVED" }]));
  openRequests();
  fireEvent.click(await screen.findByRole("button", { name: "View details" }));
  expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  expect(screen.getByRole("button", { name: "Fulfill" }).disabled).toBe(true);
  expect(screen.getByText(/Restock before fulfillment/)).toBeTruthy();
  expect(fulfillBloodRequest).not.toHaveBeenCalled();
});

it("handles a server stock conflict after confirmation without optimistic changes", async () => {
  getStocks.mockResolvedValue([{ bloodGroup: "O+", units: 5, minimumUnits: 5 }]);
  getAdminRequests.mockResolvedValue(requests([{ ...request, status: "APPROVED" }]));
  fulfillBloodRequest.mockRejectedValue({ response: { status: 409, data: { message: "Insufficient blood stock to fulfill this request" } } });
  openRequests();
  fireEvent.click(await screen.findByRole("button", { name: "View details" }));
  fireEvent.click(screen.getByRole("button", { name: "Fulfill" }));
  fireEvent.click(within(screen.getByRole("alertdialog", { name: "Fulfill request" })).getByRole("button", { name: "Confirm fulfill" }));
  expect(await screen.findByRole("alert")).toHaveProperty("textContent", expect.stringContaining("Insufficient stock"));
  expect(fulfillBloodRequest).toHaveBeenCalledWith("request-one");
  await waitFor(() => expect(getStocks).toHaveBeenCalledTimes(2));
});

it("shows no transition actions for fulfilled requests and uses supported filters", async () => {
  getAdminRequests.mockResolvedValue(requests([{ ...request, status: "FULFILLED" }]));
  openRequests();
  await screen.findByRole("button", { name: "View details" });
  fireEvent.change(screen.getByLabelText("Status"), { target: { value: "FULFILLED" } });
  await waitFor(() => expect(getAdminRequests).toHaveBeenLastCalledWith(expect.objectContaining({ status: "FULFILLED" })));
  fireEvent.click(screen.getByRole("button", { name: "View details" }));
  expect(screen.queryByRole("button", { name: "Fulfill" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
});

it("searches only the current request page and can clear the query", async () => {
  getAdminRequests.mockResolvedValue(requests());
  openRequests();
  await screen.findByRole("button", { name: "View details" });
  fireEvent.change(screen.getByRole("textbox", { name: "Search this page" }), { target: { value: "missing" } });
  expect(screen.getByText("No matches on this page")).toBeTruthy();
  expect(getAdminRequests).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
  expect(screen.getByRole("textbox", { name: "Search this page" })).toHaveProperty("value", "");
  expect(screen.getByRole("button", { name: "View details" })).toBeTruthy();
});

it("searches users on the server and confirms deactivation", async () => {
  getAdminUsers.mockResolvedValue(users());
  updateAccountStatus.mockResolvedValue({ ...person, isActive: false });
  openUsers();
  await screen.findByRole("button", { name: "View details" });
  fireEvent.change(screen.getByRole("textbox", { name: "Search users" }), { target: { value: "Asha" } });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  await waitFor(() => expect(getAdminUsers).toHaveBeenLastCalledWith(expect.objectContaining({ search: "Asha" })));
  fireEvent.click(screen.getByRole("button", { name: "View details" }));
  fireEvent.click(screen.getByRole("button", { name: "Deactivate account" }));
  expect(updateAccountStatus).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole("alertdialog", { name: "Deactivate account" })).getByRole("button", { name: "Confirm deactivation" }));
  await waitFor(() => expect(updateAccountStatus).toHaveBeenCalledWith("person-one", false));
  await waitFor(() => expect(getAdminUsers).toHaveBeenCalledTimes(3));
});

it("keeps the user header and footer outside the details scroller and restores page scroll", async () => {
  getAdminUsers.mockResolvedValue(users());
  vi.stubGlobal("scrollY", 240);
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  document.body.style.position = "relative";
  document.body.style.overflow = "auto";
  openUsers();
  fireEvent.click(await screen.findByRole("button", { name: "View details" }));
  const drawer = screen.getByRole("dialog", { name: "User details" });
  expect(drawer.parentElement).toBe(document.body);
  expect(drawer.children).toHaveLength(3);
  expect(within(drawer.children[0]).getByText("AR")).toBeTruthy();
  expect(within(drawer.children[0]).getByText("Active")).toBeTruthy();
  expect(within(drawer.children[2]).getByRole("button", { name: "Close" })).toBeTruthy();
  expect(within(drawer.children[2]).getByRole("button", { name: "Deactivate account" })).toBeTruthy();
  expect(within(drawer.children[1]).queryByRole("button")).toBeNull();
  expect(document.body.style.position).toBe("fixed");
  expect(document.body.style.top).toBe("-240px");
  fireEvent.click(within(drawer.children[2]).getByRole("button", { name: "Deactivate account" }));
  expect(screen.getByRole("alertdialog", { name: "Deactivate account" }).parentElement).toBe(document.body);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.getByRole("dialog", { name: "User details" })).toBeTruthy();
  window.scrollY = 0;
  fireEvent.keyDown(document, { key: "Escape" });
  expect(document.body.style.position).toBe("relative");
  expect(document.body.style.overflow).toBe("auto");
  expect(scrollTo).toHaveBeenCalledWith(0, 240);
  document.body.removeAttribute("style");
});

it("prevents self-deactivation and supports activation", async () => {
  getAdminUsers.mockResolvedValue(users([{ ...person, id: "admin-one", role: "admin" }, { ...person, id: "inactive-one", name: "Inactive Person", isActive: false }]));
  updateAccountStatus.mockResolvedValue({ ...person, id: "inactive-one", isActive: true });
  openUsers();
  const buttons = await screen.findAllByRole("button", { name: "View details" });
  fireEvent.click(buttons[0]);
  expect(screen.getByRole("button", { name: "Deactivate account" }).disabled).toBe(true);
  fireEvent.click(within(screen.getByRole("dialog", { name: "User details" }).children[0]).getByRole("button", { name: "Close" }));
  fireEvent.click(buttons[1]);
  fireEvent.click(screen.getByRole("button", { name: "Activate account" }));
  fireEvent.click(within(screen.getByRole("alertdialog", { name: "Activate account" })).getByRole("button", { name: "Confirm activation" }));
  await waitFor(() => expect(updateAccountStatus).toHaveBeenCalledWith("inactive-one", true));
});
