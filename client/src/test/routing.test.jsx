import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import AppRoutes from "../routes/AppRoutes.jsx";

const renderRoute = (initialEntry) =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppRoutes />
    </MemoryRouter>
  );

describe("application route resolution", () => {
  it.each([
    ["/", "Blood Management System"],
    ["/login", "LOGIN"],
    ["/register", "Register"],
    ["/dashboard", "User Dashboard"],
    ["/admin/dashboard", "Admin Dashboard"],
    ["/unrecognized-path", "Page Not Found"],
  ])("resolves %s", (path, heading) => {
    renderRoute(path);
    expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
  });

  it("does not invent authentication redirects for unguarded current routes", () => {
    renderRoute("/admin/dashboard");
    expect(screen.getByRole("heading", { name: "Admin Dashboard" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "LOGIN" })).not.toBeInTheDocument();
  });
});
