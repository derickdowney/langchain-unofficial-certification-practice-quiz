import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { createContext, useContext } from "react";
import { accountQuery } from "@/shared/account/accountQuery";
import { useOwner } from "@/shared/account/useAccount";
import {
  clearHistory,
  loadHistory,
  type OnLoad,
} from "@/shared/attempts/accountHistory";
import type { Attempt } from "@/shared/attempts/attempt";
import {
  clearAttempts,
  readAttempt,
  readAttempts,
  saveAttempt,
  type AttemptDetails,
} from "@/shared/attempts/store";
import type { Owner } from "@/shared/database";
import type { BankQuestion } from "@/shared/question_bank/bank";

/** What a page has of the history. */
export type HistoryState<T> = HistoryNotReady | { status: "ready"; data: T };

/** This browser doesn't have the account's quizzes yet. */
export type HistoryNotReady =
  { status: "loading" } | { status: "error"; retry: () => void };

/** The part of a load that is about the quizzes in progress. */
export type FollowAccount = (
  client: QueryClient,
  account: string,
) => ReturnType<OnLoad>;

/** `LoadHistory` gets it from the app, and "Try again" on a page needs it too. */
export const FollowContext = createContext<FollowAccount>(
  async () => async () => {},
);

/** `LoadHistory` runs it once for each page load. After that, only "Try again" and `loadAgain` do. */
export function useHistoryQuery(owner: Owner) {
  const follow = useContext(FollowContext);
  return queryOptions({
    queryKey: ["history", owner],
    queryFn: async ({ client }) => {
      const user = await client.fetchQuery(accountQuery);
      if (owner === null || user?.id !== owner) {
        throw new Error("Somebody else is signed in");
      }
      await loadHistory(owner, () => follow(client, owner));
      await client.invalidateQueries({ queryKey: ["attempts", owner] });
      return true; // A query has to give something.
    },
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** For when another device has changed something. If a load has just begun, it's soon enough: it asks in its turn. */
export function loadAgain(client: QueryClient, owner: Owner): Promise<void> {
  const filters = { queryKey: ["history", owner] };
  return client.refetchQueries(filters, { cancelRefetch: false });
}

/** Where `LoadHistory` is. `null` when it's done, or if nobody is signed in. */
function useLoad(owner: Owner): HistoryNotReady | null {
  const { isSuccess, isError, refetch } = useQuery({
    ...useHistoryQuery(owner),
    enabled: false,
  });
  if (owner === null || isSuccess) {
    return null;
  }
  return isError
    ? { status: "error", retry: () => void refetch() }
    : { status: "loading" };
}

// Each screen that opens reads them again, because a quiz may have ended since. "always", or the
// queries would wait while the browser is offline.

/** Every finished quiz, the newest first. `undefined` while they're being read, which takes a few milliseconds. */
export function useAttempts(): HistoryState<Attempt[]> | undefined {
  const owner = useOwner();
  const load = useLoad(owner);
  const { data } = useQuery({
    queryKey: ["attempts", owner],
    queryFn: () => readAttempts(owner),
    networkMode: "always",
    // Kept in memory, so that the browser's Back button finds the list, and its place in it, at once.
    gcTime: Infinity,
  });
  if (data === null) {
    return load ?? { status: "loading" };
  }
  return data && { status: "ready", data };
}

/** One of them, with its questions, or `null` if there is none. `undefined` while it's being read. */
export function useAttempt(
  id: string,
): HistoryState<AttemptDetails | null> | undefined {
  const owner = useOwner();
  const load = useLoad(owner);
  const { data } = useQuery({
    queryKey: ["attempts", owner, id],
    queryFn: () => readAttempt(owner, id),
    networkMode: "always",
  });
  if (data === null && load) {
    return load; // It may come with the account's quizzes.
  }
  return data === undefined ? undefined : { status: "ready", data };
}

/** Saves a finished quiz. If the next page has already read the history by then, it reads it again. */
export function useSaveAttempt() {
  const owner = useOwner();
  const client = useQueryClient();
  return async (attempt: Attempt, questions: readonly BankQuestion[]) => {
    await saveAttempt(owner, attempt, questions);
    await client.invalidateQueries({ queryKey: ["attempts", owner] });
  };
}

/**
 * Deletes every finished quiz, also in the account, and then calls `onCleared`. After that, `useAttempts` gives
 * what is really left.
 */
export function useClearAttempts(onCleared: () => void) {
  const owner = useOwner();
  const client = useQueryClient();
  return useMutation({
    mutationFn: () =>
      owner === null ? clearAttempts(null) : clearHistory(owner),
    networkMode: "always", // Or it would wait for the network, instead of saying that it didn't work.
    onSuccess: async () => {
      onCleared();
      // Also the quizzes that were opened, or the browser's Back button would show them for a moment.
      await client.resetQueries({ queryKey: ["attempts", owner] });
    },
  });
}
