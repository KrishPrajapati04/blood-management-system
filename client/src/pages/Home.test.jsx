import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../context/useAuth";
import Home from "./Home";

afterEach(cleanup);
const renderHome = auth => render(<MemoryRouter><AuthContext.Provider value={auth}><Home /></AuthContext.Provider></MemoryRouter>);

it("shows real product screenshots and public account actions", () => {
  renderHome({ status: "guest", user: null });
  const nav = screen.getByRole("navigation", { name: "Main navigation" });
  expect(within(nav).getByRole("link", { name: /Get started/ }).getAttribute("href")).toBe("/register");
  expect(within(nav).getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe("/login");
  expect(screen.getAllByRole("img")).toHaveLength(4);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Request blood.");
  fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
  expect(screen.getByRole("navigation", { name: "Mobile navigation" })).toBeTruthy();
  fireEvent.click(within(screen.getByRole("navigation", { name: "Mobile navigation" })).getByRole("link", { name: "Features" }));
  expect(screen.queryByRole("navigation", { name: "Mobile navigation" })).toBeNull();
});

it("routes authenticated administrators to their dashboard", () => {
  renderHome({ status: "ready", user: { role: "admin" } });
  const nav = screen.getByRole("navigation", { name: "Main navigation" });
  expect(within(nav).getByRole("link", { name: /Dashboard/ }).getAttribute("href")).toBe("/admin/dashboard");
  expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
});
