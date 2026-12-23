import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../context/useAuth";
import Navbar from "../components/Navbar";
import Notifications from "./Notifications";
import Profile from "./Profile";
import { getNotifications, getUnreadCount, markAllNotificationsRead, markNotificationRead } from "../services/notificationService";
import { updateProfile } from "../services/profileService";

vi.mock("../services/notificationService", () => ({
  getNotifications: vi.fn(), getUnreadCount: vi.fn(), markNotificationRead: vi.fn(), markAllNotificationsRead: vi.fn(),
}));
vi.mock("../services/profileService", () => ({ updateProfile: vi.fn() }));
beforeEach(() => {
  vi.resetAllMocks();
  getUnreadCount.mockResolvedValue(0);
});
afterEach(cleanup);

const item = { _id: "one", type: "REQUEST_APPROVED", title: "Request approved", message: "Your request was approved.", isRead: false, createdAt: "2026-12-10" };
const listing = (notifications = [item]) => ({ notifications, pagination: { page: 1, total: notifications.length, totalPages: 1, hasNextPage: false } });
const profileUser = { id: "user", name: "Test Person", email: "test@example.com", phone: "1234567890", bloodGroup: "A+", role: "user" };

it("filters and marks notifications as read while synchronizing the bell", async () => {
  getNotifications.mockResolvedValue(listing());
  getUnreadCount.mockResolvedValueOnce(2).mockResolvedValue(1);
  markNotificationRead.mockResolvedValue({ ...item, isRead: true });
  render(<MemoryRouter><AuthContext.Provider value={{ user: { id: "user", name: "Test Person" }, logout: vi.fn() }}><Navbar /><Notifications /></AuthContext.Provider></MemoryRouter>);
  expect(await screen.findByText("Request approved")).toBeTruthy();
  expect(await screen.findByRole("link", { name: "Notifications, 2 unread" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Unread" }));
  await waitFor(() => expect(getNotifications).toHaveBeenLastCalledWith(expect.objectContaining({ isRead: false })));
  fireEvent.click(await screen.findByRole("button", { name: "Mark as read" }));
  await waitFor(() => expect(markNotificationRead).toHaveBeenCalledWith("one"));
  expect(await screen.findByRole("link", { name: "Notifications, 1 unread" })).toBeTruthy();
});

it("marks all notifications as read and refreshes the list", async () => {
  getNotifications.mockResolvedValue(listing());
  getUnreadCount.mockResolvedValue(3);
  markAllNotificationsRead.mockResolvedValue(3);
  render(<MemoryRouter><AuthContext.Provider value={{ user: { id: "user", name: "Test Person", role: "user" } }}><Notifications /></AuthContext.Provider></MemoryRouter>);
  fireEvent.click(await screen.findByRole("button", { name: "Mark all as read" }));
  await waitFor(() => expect(markAllNotificationsRead).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(getNotifications).toHaveBeenCalledTimes(2));
});

it("uses administrator headings and links request and inventory notifications", async () => {
  getUnreadCount.mockResolvedValue(2);
  getNotifications.mockResolvedValue(listing([
    { ...item, _id: "urgent", type: "URGENT_REQUEST_SUBMITTED", title: "Urgent request" },
    { ...item, _id: "stock", type: "STOCK_OUT", title: "Out of stock" },
  ]));

  render(<MemoryRouter><AuthContext.Provider value={{ user: { id: "admin", role: "admin" } }}><Notifications /></AuthContext.Provider></MemoryRouter>);

  expect(await screen.findByRole("heading", { name: "Administrator notifications" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Urgent request" }).getAttribute("href")).toBe("/admin/requests");
  expect(screen.getByRole("link", { name: "Out of stock" }).getAttribute("href")).toBe("/admin/stocks");
});

it("disables mark all when there are no unread notifications", async () => {
  getNotifications.mockResolvedValue(listing([]));
  getUnreadCount.mockResolvedValue(0);
  render(<MemoryRouter><AuthContext.Provider value={{ user: { id: "user", role: "user" } }}><Notifications /></AuthContext.Provider></MemoryRouter>);

  await screen.findByText("No notifications yet");
  expect(screen.getByRole("button", { name: "Mark all as read" }).disabled).toBe(true);
});

it("validates profile fields and updates AuthContext with the saved user", async () => {
  const user = profileUser;
  const updateUser = vi.fn();
  updateProfile.mockResolvedValue({ ...user, name: "New Person" });
  render(<AuthContext.Provider value={{ user, updateUser }}><Profile /></AuthContext.Provider>);
  fireEvent.change(screen.getByRole("textbox", { name: /Full name/ }), { target: { value: "N" } });
  expect(screen.getByRole("button", { name: "Save changes" }).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Name must be at least 2 characters long")).toBeTruthy();
  expect(updateProfile).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole("textbox", { name: /Full name/ }), { target: { value: "  New Person  " } });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(updateProfile).toHaveBeenCalledWith({ name: "New Person" }));
  expect(updateUser).toHaveBeenCalledWith(expect.objectContaining({ name: "New Person" }));
  expect(await screen.findByRole("status")).toHaveProperty("textContent", "Your profile has been updated.");
  expect(screen.getByRole("button", { name: "Save changes" }).disabled).toBe(true);
  expect(screen.getByRole("button", { name: "Cancel" }).disabled).toBe(true);
  expect(screen.getByRole("textbox", { name: "Blood group" })).toHaveProperty("readOnly", true);
  expect(screen.getByText("Blood group and email cannot currently be edited.")).toBeTruthy();
  fireEvent.change(screen.getByRole("textbox", { name: /Full name/ }), { target: { value: "Newest Person" } });
  expect(screen.queryByText("Your profile has been updated.")).toBeNull();
  expect(screen.getByRole("button", { name: "Save changes" }).disabled).toBe(false);
});

it("keeps profile edits available after a backend validation error", async () => {
  const user = profileUser;
  updateProfile.mockRejectedValue({ response: { status: 400, data: { errors: [{ field: "phone", message: "Please provide a valid phone number" }] } } });
  render(<AuthContext.Provider value={{ user, updateUser: vi.fn() }}><Profile /></AuthContext.Provider>);
  fireEvent.change(screen.getByRole("textbox", { name: /Phone number/ }), { target: { value: "9876543210" } });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Please provide a valid phone number")).toBeTruthy();
  expect(screen.getByRole("textbox", { name: /Phone number/ })).toHaveProperty("value", "9876543210");
  expect(screen.getByRole("button", { name: "Save changes" }).disabled).toBe(false);
});

it("disables unchanged actions and blocks an unchanged Enter submission", () => {
  render(<AuthContext.Provider value={{ user: profileUser, updateUser: vi.fn() }}><Profile /></AuthContext.Provider>);
  const name = screen.getByRole("textbox", { name: /Full name/ });
  expect(screen.getByRole("button", { name: "Save changes" }).disabled).toBe(true);
  expect(screen.getByRole("button", { name: "Cancel" }).disabled).toBe(true);
  fireEvent.submit(name.closest("form"));
  expect(updateProfile).not.toHaveBeenCalled();
  expect(screen.queryByText("Your profile has been updated.")).toBeNull();
  fireEvent.change(name, { target: { value: "Another Person" } });
  expect(screen.getByRole("button", { name: "Save changes" }).disabled).toBe(false);
  expect(screen.getByRole("button", { name: "Cancel" }).disabled).toBe(false);
});

it("cancels edits locally and restores the last saved values", async () => {
  updateProfile.mockResolvedValue({ ...profileUser, name: "Saved Person" });
  render(<AuthContext.Provider value={{ user: profileUser, updateUser: vi.fn() }}><Profile /></AuthContext.Provider>);
  const name = screen.getByRole("textbox", { name: /Full name/ });
  fireEvent.change(name, { target: { value: "Saved Person" } });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await screen.findByRole("status");
  fireEvent.change(name, { target: { value: "Unsaved Person" } });
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(name).toHaveProperty("value", "Saved Person");
  expect(updateProfile).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Save changes" }).disabled).toBe(true);
  expect(screen.getByRole("button", { name: "Cancel" }).disabled).toBe(true);
});

it("shows saving and prevents duplicate requests", async () => {
  let finish;
  updateProfile.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  render(<AuthContext.Provider value={{ user: profileUser, updateUser: vi.fn() }}><Profile /></AuthContext.Provider>);
  const name = screen.getByRole("textbox", { name: /Full name/ });
  fireEvent.change(name, { target: { value: "Saved Person" } });
  fireEvent.submit(name.closest("form"));
  expect(screen.getByRole("button", { name: "Saving..." }).disabled).toBe(true);
  expect(screen.getByRole("button", { name: "Cancel" }).disabled).toBe(true);
  fireEvent.submit(name.closest("form"));
  expect(updateProfile).toHaveBeenCalledTimes(1);
  finish({ ...profileUser, name: "Saved Person" });
  await screen.findByRole("status");
  expect(screen.getByRole("button", { name: "Save changes" }).disabled).toBe(true);
});
