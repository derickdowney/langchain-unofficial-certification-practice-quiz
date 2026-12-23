import { useQuery } from "@tanstack/react-query";
import type { Attempt } from "@/shared/attempts/attempt";
import {
  readAttempt,
  readAttempts,
  type AttemptDetails,
} from "@/shared/attempts/store";

// Each screen that opens reads them again, because a quiz may have ended since. "always", or the
// queries would wait while the browser is offline.

/** Every finished quiz, the newest first. `undefined` while they're being read. */
export function useAttempts(): Attempt[] | undefined {
  return useQuery({
    queryKey: ["attempts"],
    queryFn: readAttempts,
    networkMode: "always",
    // Kept in memory, so that the browser's Back button finds the list, and its place in it, at once.
    gcTime: Infinity,
  }).data;
}

/** One of them, with its questions. `undefined` while it's being read, and `null` if there is none. */
export function useAttempt(id: string): AttemptDetails | null | undefined {
  return useQuery({
    queryKey: ["attempts", id],
    queryFn: () => readAttempt(id),
    networkMode: "always",
  }).data;
}
