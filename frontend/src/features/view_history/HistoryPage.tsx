import { type FocusEvent, useEffect, useRef } from "react";
import { Link } from "react-router";
import { ClearHistory } from "@/features/view_history/ClearHistory";
import { FinishedAt } from "@/features/view_history/FinishedAt";
import { describeAttempt } from "@/features/view_history/logic";
import type { Attempt } from "@/shared/attempts/attempt";
import { useAttempts, useClearAttempts } from "@/shared/attempts/useAttempts";
import { KeyCap } from "@/shared/ui/KeyCap";

interface HistoryPageProps {
  /** Called when the visitor clears the history, for what other slices keep of finished quizzes. */
  onClear: () => void;
}

/** Every quiz that was finished in this browser, the newest first. */
export function HistoryPage({ onClear }: HistoryPageProps) {
  const attempts = useAttempts();
  const clearAttempts = useClearAttempts();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // So that screen readers notice the new page. It doesn't scroll, or the browser's Back button would
  // lose the place in a long list.
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);

  async function clear() {
    onClear();
    await clearAttempts();
    headingRef.current?.focus(); // The button that had it is gone.
  }

  return (
    <main className="history">
      <h1 ref={headingRef} tabIndex={-1}>
        Your history
      </h1>
      <div className="history-top">
        <Link to="/" aria-keyshortcuts="1">
          <KeyCap name="1" />
          Back to the start
        </Link>
        {attempts !== undefined && attempts.length > 0 && (
          <ClearHistory count={attempts.length} onClear={() => void clear()} />
        )}
      </div>
      {attempts?.length === 0 && <p>Your history is empty.</p>}
      {attempts !== undefined && attempts.length > 0 && (
        <>
          <ul className="attempt-list">
            {attempts.map((attempt, index) => (
              <li key={attempt.id}>
                {/* 2 to 8 lead to the newest seven. 9 clears the history. */}
                <AttemptLink
                  attempt={attempt}
                  shortcut={index < 7 ? String(index + 2) : undefined}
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
