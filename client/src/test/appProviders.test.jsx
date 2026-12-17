import { useQuery, useQueryClient } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import AppProviders from "../app/providers/AppProviders.jsx";
import { createAppQueryClient, shouldRetryQuery } from "../app/queryClient.js";

const mountedClients = new Set();

function ClientProbe({ onClient, children }) {
  const queryClient = useQueryClient();
  onClient?.(queryClient);
  return children ?? <span>Provider child rendered</span>;
}

function QueryProbe() {
  const { data } = useQuery({
    queryKey: ["synthetic", "provider-test"],
    queryFn: async () => "synthetic result",
  });
  return <p>{data ?? "Loading synthetic result"}</p>;
}

afterEach(() => {
  mountedClients.forEach((client) => client.clear());
  mountedClients.clear();
});

describe("AppProviders", () => {
  it("renders children and exposes a QueryClient that stays stable on rerender", () => {
    const seenClients = [];
    const onClient = (client) => seenClients.push(client);
    const view = render(
      <AppProviders>
        <ClientProbe onClient={onClient} />
      </AppProviders>
    );
    mountedClients.add(seenClients[0]);
    expect(screen.getByText("Provider child rendered")).toBeInTheDocument();

    view.rerender(
      <AppProviders>
        <ClientProbe onClient={onClient} />
      </AppProviders>
    );
    expect(seenClients[1]).toBe(seenClients[0]);
  });

  it("uses an injected QueryClient and keeps separate clients' caches isolated", () => {
    const first = createAppQueryClient();
    const second = createAppQueryClient();
    mountedClients.add(first);
    mountedClients.add(second);
    first.setQueryData(["private"], "first account");

    const view = render(
      <AppProviders queryClient={first}>
        <ClientProbe onClient={(client) => expect(client).toBe(first)} />
      </AppProviders>
    );
    expect(first.getQueryData(["private"])).toBe("first account");
    expect(second.getQueryData(["private"])).toBeUndefined();

    view.rerender(
      <AppProviders queryClient={second}>
        <ClientProbe onClient={(client) => expect(client).toBe(second)} />
      </AppProviders>
    );
    expect(second.getQueryData(["private"])).toBeUndefined();
  });

  it("runs a synthetic query successfully", async () => {
    const client = createAppQueryClient();
    mountedClients.add(client);
    render(
      <AppProviders queryClient={client}>
        <QueryProbe />
      </AppProviders>
    );
    expect(await screen.findByText("synthetic result")).toBeInTheDocument();
  });
});

describe("query retry policy", () => {
  it.each([400, 401, 403, 404, 409, 422, 429])(
    "does not retry HTTP %s responses",
    (status) => {
      expect(shouldRetryQuery(0, { response: { status } })).toBe(false);
    }
  );

  it("does not retry canceled requests or beyond one retry", () => {
    expect(shouldRetryQuery(0, { code: "ERR_CANCELED" })).toBe(false);
    expect(shouldRetryQuery(1, { code: "ERR_NETWORK" })).toBe(false);
  });

  it("retries eligible transient network and server failures once", () => {
    expect(shouldRetryQuery(0, { code: "ECONNRESET" })).toBe(true);
    expect(shouldRetryQuery(0, { response: { status: 503 } })).toBe(true);
    expect(shouldRetryQuery(0, new Error("programming error"))).toBe(false);
  });

  it("never retries mutations", () => {
    const client = createAppQueryClient();
    mountedClients.add(client);
    expect(client.getDefaultOptions().mutations.retry).toBe(false);
  });
});
