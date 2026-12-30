import { createContext, useContext } from "react";
import type { Account } from "@/shared/account/store";

/** `AccountProvider` fills it. Without that one, as in most tests, nobody is signed in. */
export const AccountContext = createContext<Account | null | undefined>(null);

/**
 * Who is signed in, or `null`. Only right after signing in it's `undefined`, until the server has said who
 * it is.
 */
export function useAccount(): Account | null | undefined {
  return useContext(AccountContext);
}
