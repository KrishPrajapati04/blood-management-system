import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";


const Counter = () => {
  const [count, setCount] = useState(0);
  return (
    <button onClick={() => setCount((value) => value + 1)}>
      Clicked {count} times
    </button>
  );
};

describe("frontend foundation", () => {
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("renders with jest-dom matchers and responds to user interaction", () => {
    render(<Counter />);
    const button = screen.getByRole("button", { name: "Clicked 0 times" });
    expect(button).toBeInTheDocument();
    fireEvent.click(button);
    expect(screen.getByRole("button", { name: "Clicked 1 times" })).toBeInTheDocument();
  });

  it("uses the versioned default and supports an environment override", async () => {
    vi.stubEnv("VITE_API_URL", "");
    vi.resetModules();
    const defaultApi = await import("../services/api.js");
    expect(defaultApi.default.defaults.baseURL).toBe("http://localhost:5000/api/v1");

    vi.stubEnv("VITE_API_URL", "https://api.example.test/api/v1/");
    vi.resetModules();
    const configuredApi = await import("../services/api.js");
    expect(configuredApi.default.defaults.baseURL).toBe("https://api.example.test/api/v1");
  });

  it("keeps service paths from duplicating the API version prefix", async () => {
    vi.stubEnv("VITE_API_URL", "https://api.example.test/api/v1/");
    vi.resetModules();
    const { default: api } = await import("../services/api.js");
    const adapter = vi.fn(async (config) => ({
      data: {}, status: 200, statusText: "OK", headers: {}, config,
    }));
    api.defaults.adapter = adapter;
    await api.get("/auth/me");
    expect(adapter.mock.calls[0][0].url).toBe("/auth/me");
    expect(new URL(adapter.mock.calls[0][0].baseURL).pathname).toBe("/api/v1");
  });

  it("attaches tokens only to the configured API and filters invalid token values", async () => {
    vi.stubEnv("VITE_API_URL", "https://api.example.test/api/v1");
    vi.resetModules();
    const { default: api } = await import("../services/api.js");
    const adapter = vi.fn(async (config) => ({
      data: {}, status: 200, statusText: "OK", headers: {}, config,
    }));
    api.defaults.adapter = adapter;

    localStorage.setItem("token", "safe-test-token");
    await api.get("/auth/me");
    expect(adapter.mock.calls[0][0].headers.Authorization).toBe("Bearer safe-test-token");

    await api.get("https://external.example/path");
    expect(adapter.mock.calls[1][0].headers.Authorization).toBeUndefined();

    const invalidTokens = [null, "", "   ", "undefined", "null"];
    for (const invalidToken of invalidTokens) {
      if (invalidToken === null) localStorage.removeItem("token");
      else localStorage.setItem("token", invalidToken);
      await api.get("/auth/me");
      expect(adapter.mock.calls.at(-1)[0].headers.Authorization).toBeUndefined();
    }

    localStorage.setItem("token", "  trimmed-token  ");
    await api.get("/auth/me");
    expect(adapter.mock.calls.at(-1)[0].headers.Authorization).toBe("Bearer trimmed-token");

    await api.get("/auth/me", { baseURL: "https://external.example/api" });
    expect(adapter.mock.calls.at(-1)[0].headers.Authorization).toBeUndefined();
  });
});
