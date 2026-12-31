import { useId, useState } from "react";
import {
  inWords,
  itOrThem,
  movingText,
} from "@/features/import_local_history/logic";
import type { LocalQuizzes } from "@/features/import_local_history/useLocalQuizzes";
import {
  hasDeclinedMove,
  saveDeclinedMove,
} from "@/shared/account/declinedMove";
import { ACCOUNT_FULL } from "@/shared/account/fullAccount";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";

interface ImportDialogProps {
  /** The ID of the account that is signed in. */
  account: string;
  local: LocalQuizzes;
}

/**
 * For the start page: asks whether to move the quizzes in this browser into the account. Somebody else may have
 * taken them, so nothing moves without a "Yes". After a "No", it never asks this account again (`ImportLine`).
 */
export function ImportDialog({ account, local }: ImportDialogProps) {
  const { quizzes, left, isMoving, problem, move } = local;
  const state = useQuestionBank(); // For the stars.
  // While they move, only the page where the visitor has said "Yes" shows it.
  const [isClosed, setIsClosed] = useState(
    isMoving || hasDeclinedMove(account),
  );
  const id = useId();
  if (isClosed || quizzes.length === 0 || state.status !== "ready") {
    return null;
  }

  /** Whatever is still here stays here, also if they are moving already. */
  function keepHere() {
    saveDeclinedMove(account, true);
    setIsClosed(true);
  }

  const count = quizzes.length;
  // Unlike before something is deleted, "Yes" comes first and has the focus. After a "No" by mistake, the account
  // has none of the visitor's stars.
  return (
    <dialog
      ref={open}
      className="question-dialog"
      aria-labelledby={`${id}-question`}
      aria-describedby={`${id}-content`}
      onCancel={keepHere} // Escape
    >
      <h2 id={`${id}-question`}>
        Move the {count === 1 ? "quiz" : "quizzes"} in this browser into your
        account?
      </h2>
      <p id={`${id}-content`}>{inWords(quizzes, state.bank)}</p>
      {problem && (
        <p role="alert">
          {problem === "full"
            ? ACCOUNT_FULL
            : `Moving ${itOrThem(count)} didn't work. Please try again.`}
        </p>
      )}
      <button
        type="button"
        className="choice"
        // Not `disabled`, which would take the focus away.
        aria-disabled={isMoving}
        onClick={move}
      >
        {isMoving ? movingText(count, left) : `Yes, move ${itOrThem(count)}`}
      </button>
      <button type="button" className="choice" onClick={keepHere}>
        No, leave {itOrThem(count)} here
      </button>
    </dialog>
  );
}

function open(dialog: HTMLDialogElement) {
  dialog.showModal();
  return () => dialog.close();
}
