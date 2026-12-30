import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { accountQuery } from "@/shared/account/accountQuery";
import { readAccount } from "@/shared/account/store";
import { AccountContext } from "@/shared/account/useAccount";
import { closeAccountDatabase } from "@/shared/database";

interface AccountProviderProps {
  /** The pages of the site. */
  children: ReactNode;
  /**
   * Shown in their place right after signing in, until the server has said who it is. Until then, no page
   * can know whose quizzes to show, or where to save a new one.
   */
  fallback: ReactNode;
}

/**
 * Tells every page who is signed in (`useAccount`): the account that the browser remembers right away, and
 * then what the server says, once for each page load. If the server can't say it, the remembered one stays.
 */
export function AccountProvider({ children, fallback }: AccountProviderProps) {
  const client = useQueryClient();
  const [remembered] = useState(readAccount);
  // Right after signing in, the remembered one may be somebody else, so it doesn't count. The start page
  // takes this out of the address (SignInNotice), so it's read only once.
  const [signingIn] = useState(
    () => new URLSearchParams(window.location.search).get("sign-in") === "done",
  );
  const { data, isError } = useQuery(accountQuery);
  const unconfirmed = signingIn ? (isError ? null : undefined) : remembered;
  const account = data === undefined ? unconfirmed : data;

  /** Another tab may have signed somebody in or out. */
  const follow = useEffectEvent(() => {
    const now = readAccount();
    if (account && account.id !== now?.id) {
      closeAccountDatabase(account.id);
      window.location.reload(); // Nothing of the old account stays on the screen.
    } else if (now) {
      client.setQueryData(accountQuery.queryKey, now);
    }
  });
  useEffect(() => {
    // The Back button can bring this page back just as it was, and it has missed every event since.
    const onPageShow = ({ persisted }: PageTransitionEvent) => {
      if (persisted) follow();
    };
    window.addEventListener("storage", follow);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("storage", follow);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  return account === undefined ? (
    fallback
  ) : (
    <AccountContext value={account}>{children}</AccountContext>
  );
}
