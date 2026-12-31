import { ACCOUNT_FULL, useIsFull } from "@/shared/account/fullAccount";

/** For the start page and the history page: that new quizzes stay in this browser, and what helps. */
export function FullNotice() {
  return (
    useIsFull() && (
      <p role="alert" className="notice">
        {ACCOUNT_FULL}
      </p>
    )
  );
}
