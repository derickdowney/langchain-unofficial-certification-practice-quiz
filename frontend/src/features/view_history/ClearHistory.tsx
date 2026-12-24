import { useId, useRef } from "react";
import type { Attempt } from "@/shared/attempts/attempt";
import { KeyCap } from "@/shared/ui/KeyCap";

interface ClearHistoryProps {
  /** The quizzes to delete. */
  attempts: readonly Attempt[];
  /** Deletes them. */
  onClear: () => void;
}

/** A button that deletes every finished quiz, but asks first. */
export function ClearHistory({ attempts, onClear }: ClearHistoryProps) {
  const count = attempts.length;
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  function clear() {
    dialog.current?.close();
    onClear();
  }

  return (
    <>
      {/* Always 9, and never a number that opens a quiz when there are more of them. Not 2 either, though it
          would be next from the top: pressed twice by mistake, that would delete everything. */}
      <button
        type="button"
        className="clear-history"
        aria-haspopup="dialog"
        aria-keyshortcuts="9"
        onClick={() => dialog.current?.showModal()}
      >
        <KeyCap name="9" />
        Clear history
      </button>

      {/* The same question as before an unfinished quiz is deleted. The first choice gets the focus, so
          Enter keeps the history, and so does Escape. */}
      <dialog
        ref={dialog}
        className="delete-dialog"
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
        </p>
        <button
          type="button"
          className="choice"
          aria-keyshortcuts="1"
          onClick={() => dialog.current?.close()}
        >
          <KeyCap name="1" />
          No, keep it
        </button>
        <button
          type="button"
          className="choice"
          aria-keyshortcuts="2"
          onClick={clear}
        >
          <KeyCap name="2" />
          Yes, clear it
        </button>
      </dialog>
    </>
  );
}
