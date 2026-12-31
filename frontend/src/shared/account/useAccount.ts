import { createContext, useContext } from "react";
import type { Account } from "@/shared/account/store";
import type { Owner } from "@/shared/database";

/** `AccountProvider` fills it. Without that one, as in most tests, nobody is signed in. */
export const AccountContext = createContext<Account | null>(null);

/** Who is signed in, or `null`. */
export function useAccount(): Account | null {
  return useContext(AccountContext);
}

/** Whose quizzes this page has: those of the account, or the browser's own. */
export function useOwner(): Owner {
  return useAccount()?.id ?? null;
}
