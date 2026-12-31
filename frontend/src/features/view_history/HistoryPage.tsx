import { type FocusEvent, type ReactNode, useEffect, useRef } from "react";
import { Link } from "react-router";
import { ClearHistory } from "@/features/view_history/ClearHistory";
import { FullNotice } from "@/shared/account/FullNotice";
import { useAccount } from "@/shared/account/useAccount";
import type { Attempt } from "@/shared/attempts/attempt";
import { describeAttempt } from "@/shared/attempts/describe";
import { FinishedAt } from "@/shared/attempts/FinishedAt";
import { HistoryNotLoaded } from "@/shared/attempts/HistoryNotLoaded";
import { useAttempts, useClearAttempts } from "@/shared/attempts/useAttempts";

interface HistoryPageProps {
  /** Called when the visitor clears the history, for what other slices keep of finished quizzes. */
  onClear: () => void;
  /** Shown above the list: that there are quizzes only in this browser, and not in the account. Empty without any. */
  onlyHere?: ReactNode;
  /** For a visitor without an account: below the list, where the page says how long it lasts. */
  signInLink: ReactNode;
}

/** Every quiz that was finished in this browser, or in the visitor's account. The newest comes first. */
export function HistoryPage({
  onClear,
  onlyHere,
  signInLink,
}: HistoryPageProps) {
  const account = useAccount();
  const history = useAttempts();
  const attempts = history?.status === "ready" ? history.data : undefined;
  const { mutate: clear, isPending, isError } = useClearAttempts(onClear);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // So that screen readers notice the new page. Also once the quizzes from this browser have moved, because the
  // button that had the focus is gone. It doesn't scroll, or the browser's Back button would lose the place in a
  // long list.
  const hasMore = Boolean(onlyHere);
  useEffect(
    () => headingRef.current?.focus({ preventScroll: true }),
    [hasMore],
  );

  return (
    <main>
      <h1 ref={headingRef} tabIndex={-1}>
        Your history
      </h1>
      <FullNotice />
      <div className="history-top">
        <Link to="/">Back to the start</Link>
        {attempts !== undefined && attempts.length > 0 && (
          <ClearHistory
            attempts={attempts}
            onClear={() =>
              clear(undefined, {
                onSuccess: () => headingRef.current?.focus(), // The button that had it is gone.
              })
            }
            clearing={isPending}
          />
        )}
      </div>
      {isError && (
        <p role="alert">Clearing your history didn't work. Please try again.</p>
      )}
      {onlyHere}
      {history && history.status !== "ready" && (
        <HistoryNotLoaded state={history} />
      )}
      {attempts?.length === 0 && !hasMore && <p>Your history is empty.</p>}
      {attempts !== undefined && attempts.length > 0 && (
        <>
          <ul className="attempt-list">
            {attempts.map((attempt) => (
              <li key={attempt.id}>
                <AttemptLink attempt={attempt} />
              </li>
            ))}
          </ul>
          <p className="history-note">
            {account ? (
              `Kept in your account, ${account.email}.`
            ) : (
              <>
                Kept in this browser only. Safari deletes it after about a week
                without a visit. {signInLink} to keep it in an account.
              </>
            )}
          </p>
        </>
      )}
    </main>
  );
}

function AttemptLink({ attempt }: { attempt: Attempt }) {
  const { shortTitle, percent, correct, total } = describeAttempt(attempt);
  return (
    <Link to={`/history/${attempt.id}`} onFocus={showWholeRow}>
      <span className="attempt-title">{shortTitle}</span>{" "}
      <span className="attempt-score">{percent}%</span>{" "}
      <FinishedAt attempt={attempt} />{" "}
      <span className="attempt-count">
        {correct} of {total}
      </span>
    </Link>
  );
}

/**
 * For the keyboard in Firefox, which doesn't scroll to a row that is partly in view already. Not for a
 * click, which would miss a row that moves.
 */
function showWholeRow({ currentTarget: row }: FocusEvent<HTMLElement>) {
  if (row.matches(":focus-visible")) row.scrollIntoView({ block: "nearest" });
}
