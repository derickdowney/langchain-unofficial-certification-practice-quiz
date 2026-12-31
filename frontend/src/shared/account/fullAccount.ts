import { useSyncExternalStore } from "react";
import { useOwner } from "@/shared/account/useAccount";

export const ACCOUNT_FULL =
  "Your account is full. Clear your history to save more quizzes.";

/** The account that had no room for the last new quiz. After a page load, the next one that is sent shows it again. */
let fullAccount: string | null = null;
const listeners = new Set<() => void>();

export function setFullAccount(account: string | null): void {
  fullAccount = account;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Whether the visitor's account has no room for a new quiz. */
export function useIsFull(): boolean {
  const owner = useOwner();
  const full = useSyncExternalStore(subscribe, () => fullAccount);
  return owner !== null && owner === full;
}
