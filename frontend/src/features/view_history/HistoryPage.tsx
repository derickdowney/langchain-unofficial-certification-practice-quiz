import { type FocusEvent, useEffect, useRef } from "react";
import { Link } from "react-router";
import { FinishedAt } from "@/features/view_history/FinishedAt";
import { describeAttempt } from "@/features/view_history/logic";
import type { Attempt } from "@/shared/attempts/attempt";
import { useAttempts } from "@/shared/attempts/useAttempts";
import { KeyCap } from "@/shared/ui/KeyCap";

/** Every quiz that was finished in this browser, the newest first. */
export function HistoryPage() {
  const attempts = useAttempts();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // So that screen readers notice the new page. It doesn't scroll, or the browser's Back button would
  // lose the place in a long list.
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);

  return (
    <main className="history">
      <h1 ref={headingRef} tabIndex={-1}>
        Your history
      </h1>
      <Link to="/" aria-keyshortcuts="1">
        <KeyCap name="1" />
        Back to the start
      </Link>
      {attempts?.length === 0 && <p>You haven't finished a quiz yet.</p>}
      {attempts !== undefined && attempts.length > 0 && (
        <>
          <ul className="attempt-list">
            {attempts.map((attempt, index) => (
              <li key={attempt.id}>
                {/* The keys go from 1 to 9, so they lead to the newest eight. */}
                <AttemptLink
                  attempt={attempt}
                  shortcut={index < 8 ? String(index + 2) : undefined}
                />
              </li>
            ))}
          </ul>
          <p className="history-note">
            Kept in this browser only. Safari deletes it after about a week
            without a visit.
          </p>
        </>
      )}
    </main>
  );
}

function AttemptLink({
  attempt,
  shortcut,
}: {
  attempt: Attempt;
  shortcut: string | undefined;
}) {
  const { name, chosen, percent, correct, total } = describeAttempt(attempt);
  return (
    <Link
      to={`/history/${attempt.id}`}
      aria-keyshortcuts={shortcut}
      onFocus={showWholeRow}
    >
      {shortcut && <KeyCap name={shortcut} />}
      {/* Only Practice Mode has a choice, so its name isn't needed in every row. */}
      <span className="attempt-title">{chosen || name}</span>{" "}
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
