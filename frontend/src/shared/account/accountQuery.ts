import { queryOptions } from "@tanstack/react-query";
import { leaveDeletedAccount } from "@/shared/account/leaveDeletedAccount";
import { readAccount, saveAccount, type Account } from "@/shared/account/store";
import { apiGet } from "@/shared/api";

/** Asks the server who is signed in, once for each page load. */
export const accountQuery = queryOptions({
  queryKey: ["account"],
  queryFn: loadAccount,
  staleTime: Infinity,
});

/** It also remembers the answer for the next visit. */
async function loadAccount(): Promise<Account | null> {
  const before = readAccount();
  const { user, deleted } = await apiGet<{
    user: Account | null;
    /** Nobody is signed in, because this account was deleted, for example on another device. */
    deleted?: boolean;
  }>("/me", { account: before?.id });
  const now = readAccount();
  if (now?.id !== before?.id) {
    return now; // Somebody has signed in or out in the meantime, so the answer can be out of date.
  }
  if (before && deleted) {
    return leaveDeletedAccount(before.id);
  }
  saveAccount(user);
  return user;
}
