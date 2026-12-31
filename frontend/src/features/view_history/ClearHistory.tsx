import { useId, useRef } from "react";
import { useAccount } from "@/shared/account/useAccount";
import type { Attempt } from "@/shared/attempts/attempt";

interface ClearHistoryProps {
  /** The quizzes to delete. */
  attempts: readonly Attempt[];
  /** Deletes them. */
  onClear: () => void;
  /** They're being deleted right now. In an account, that takes a moment. */
  clearing: boolean;
}

/** A button that deletes every finished quiz, but asks first. */
export function ClearHistory({
  attempts,
  onClear,
  clearing,
}: ClearHistoryProps) {
  const count = attempts.length;
  const isInAccount = useAccount() !== null;
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  function clear() {
    dialog.current?.close();
    onClear();
  }

  return (
    <>
      <button
        type="button"
        className="small-button clear-history"
        aria-haspopup="dialog"
        // Not `disabled`, which would take the focus away.
        aria-disabled={clearing}
        onClick={() => {
          if (!clearing) dialog.current?.showModal();
        }}
      >
        {clearing ? "Clearing…" : "Clear history"}
      </button>

      {/* The same question as before an unfinished quiz is deleted. The first choice gets the focus, so
          Enter keeps the history, and so does Escape. */}
      <dialog
        ref={dialog}
        className="question-dialog"
        aria-labelledby={`${id}-question`}
        aria-describedby={`${id}-content`}
      >
        <h2 id={`${id}-question`}>
          Are you sure you want to clear your history?
        </h2>
        <p id={`${id}-content`}>
          It has {count} {count === 1 ? "quiz" : "quizzes"}
          {attempts.some(({ mode }) => mode === "exam") && ", your stars"}, and
          the questions you got wrong.
          {isInAccount && " It will be gone on all your devices."}
        </p>
        <button
          type="button"
          className="choice"
          onClick={() => dialog.current?.close()}
        >
          No, keep it
        </button>
        <button type="button" className="choice" onClick={clear}>
          Yes, clear it
        </button>
      </dialog>
    </>
  );
}
