import { useQuery } from "@tanstack/react-query";
import { useOwner } from "@/shared/account/useAccount";
import { historyQuery } from "@/shared/attempts/useAttempts";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";

/**
 * When the site is opened, this sends what the account doesn't have yet, and then loads its history. It shows
 * nothing itself: the pages get the history from `useAttempts`. Without an account, it does nothing.
 */
export function LoadHistory() {
  const account = useOwner();
  return account !== null && <LoadHistoryOf key={account} account={account} />;
}

function LoadHistoryOf({ account }: { account: string }) {
  // The bank has most of the questions in the history. So on a new device, it waits for that one.
  const bank = useQuestionBank();
  useQuery({ ...historyQuery(account), enabled: bank.status !== "loading" });
  return null;
}
