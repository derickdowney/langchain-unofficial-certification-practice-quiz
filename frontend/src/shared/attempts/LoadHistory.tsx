import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useOwner } from "@/shared/account/useAccount";
import {
  FollowContext,
  useHistoryQuery,
  type FollowAccount,
} from "@/shared/attempts/useAttempts";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";

interface LoadHistoryProps {
  /** Takes over the quizzes in progress. They are another slice, so the app passes it in. */
  follow: FollowAccount;
  children: ReactNode;
}

/**
 * When the site is opened, this sends what the account doesn't have yet, and then loads its quizzes. It shows
 * nothing itself: the pages in it get the history from `useAttempts`. Without an account, it does nothing.
 */
export function LoadHistory({ follow, children }: LoadHistoryProps) {
  const account = useOwner();
  return (
    <FollowContext value={follow}>
      {account !== null && <LoadHistoryOf key={account} account={account} />}
      {children}
    </FollowContext>
  );
}

function LoadHistoryOf({ account }: { account: string }) {
  // The bank has most of the questions in the history. So on a new device, it waits for that one.
  const bank = useQuestionBank();
  const query = useHistoryQuery(account);
  useQuery({ ...query, enabled: bank.status !== "loading" });
  return null;
}
