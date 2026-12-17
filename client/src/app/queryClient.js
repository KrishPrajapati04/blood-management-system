import { QueryClient } from "@tanstack/react-query";

const QUERY_STALE_TIME_MS = 30_000;
const QUERY_GC_TIME_MS = 5 * 60_000;
const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 409, 422, 429]);
const TRANSIENT_NETWORK_CODES = new Set([
  "ERR_NETWORK",
  "ECONNRESET",
  "ETIMEDOUT",
  "ECONNREFUSED",
  "EAI_AGAIN",
]);

export const shouldRetryQuery = (failureCount, error) => {
  if (failureCount >= 1 || error?.name === "CanceledError" || error?.code === "ERR_CANCELED") {
    return false;
  }

  const status = error?.response?.status ?? error?.status;
  if (NON_RETRYABLE_STATUSES.has(status)) return false;
  if (Number.isInteger(status)) return status >= 500 && status <= 599;

  if (TRANSIENT_NETWORK_CODES.has(error?.code)) return true;
  return error instanceof TypeError && /fetch|network|connection/i.test(error.message);
};

export const createAppQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: QUERY_STALE_TIME_MS,
        gcTime: QUERY_GC_TIME_MS,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
        retry: shouldRetryQuery,
      },
      mutations: {
        retry: false,
      },
    },
  });

// When authentication is added, cancel private queries and clear this cache
// on logout/account changes. Use account-aware query keys, never token values,
// and invalidate affected resources after successful mutations.
