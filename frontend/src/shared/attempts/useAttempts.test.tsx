// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import type { Attempt } from "@/shared/attempts/attempt";
import { useAttempts, useSaveAttempt } from "@/shared/attempts/useAttempts";

test("a page that has read the history already gets a quiz as soon as it's saved", async () => {
  const client = new QueryClient();
  const { result } = renderHook(
    () => ({ history: useAttempts(), save: useSaveAttempt() }),
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  await waitFor(() =>
    expect(result.current.history).toEqual({ status: "ready", data: [] }),
  );

  const attempt: Attempt = {
    id: "a",
    mode: "exam",
    settings: null,
    bank_version: "a",
    started_at: "2026-12-16T21:43:42.000Z",
    finished_at: "2026-12-16T21:50:00.000Z",
    answers: [],
  };
  await act(() => result.current.save(attempt, []));

  await waitFor(() =>
    expect(result.current.history).toEqual({
      status: "ready",
      data: [attempt],
    }),
  );
});
