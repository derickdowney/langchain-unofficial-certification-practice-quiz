import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useOwner } from "@/shared/account/useAccount";
import type { Attempt } from "@/shared/attempts/attempt";
import {
  clearAttempts,
  readAttempt,
  readAttempts,
  type AttemptDetails,
} from "@/shared/attempts/store";

// Each screen that opens reads them again, because a quiz may have ended since. "always", or the
// queries would wait while the browser is offline.

/** Every finished quiz, the newest first. `undefined` while they're being read. */
export function useAttempts(): Attempt[] | undefined {
  const owner = useOwner();
  return useQuery({
    queryKey: ["attempts", owner],
    queryFn: () => readAttempts(owner),
    networkMode: "always",
    // Kept in memory, so that the browser's Back button finds the list, and its place in it, at once.
    gcTime: Infinity,
  }).data;
}

/** One of them, with its questions. `undefined` while it's being read, and `null` if there is none. */
export function useAttempt(id: string): AttemptDetails | null | undefined {
  const owner = useOwner();
  return useQuery({
    queryKey: ["attempts", owner, id],
    queryFn: () => readAttempt(owner, id),
    networkMode: "always",
  }).data;
}

/** Deletes every finished quiz. When that's done, `useAttempts` gives what is really left. */
export function useClearAttempts(): () => Promise<void> {
  const owner = useOwner();
  const client = useQueryClient();
  return async () => {
    await clearAttempts(owner);
    // Also the quizzes that were opened, or the browser's Back button would show them for a moment.
    await client.resetQueries({ queryKey: ["attempts", owner] });
  };
}
