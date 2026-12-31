import { itOrThem, movingText } from "@/features/import_local_history/logic";
import type { LocalQuizzes } from "@/features/import_local_history/useLocalQuizzes";

/** For the history page, as long as there are quizzes that aren't in the account: how many, and a button to move them. */
export function ImportLine({ local }: { local: LocalQuizzes }) {
  const { quizzes, left, isMoving, problem, move } = local;
  const count = quizzes.length;
  return (
    <>
      <div className="import-line">
        <span>
          {count === 1 ? "1 quiz is" : `${count} quizzes are`} only in this
          browser.
        </span>
        <button
          type="button"
          className="small-button"
          // Not `disabled`, which would take the focus away.
          aria-disabled={isMoving}
          onClick={move}
        >
          {isMoving
            ? movingText(count, left)
            : `Move ${itOrThem(count)} into your account`}
        </button>
      </div>
      {/* If the account is full, the page says so itself. */}
      {problem === "failed" && (
        <p role="alert">
          Moving {itOrThem(count)} didn't work. Please try again.
        </p>
      )}
    </>
  );
}
