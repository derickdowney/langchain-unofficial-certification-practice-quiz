import { useId, useRef } from "react";
import { Link } from "react-router";
import { QUIZ_NAMES, QUIZ_PATHS, type Quiz } from "@/features/take_quiz/logic";
import { useSavedQuiz } from "@/features/take_quiz/useSavedQuiz";
import { KeyCap } from "@/shared/ui/KeyCap";

interface ContinueQuizProps {
  /** An unfinished quiz. */
  quiz: Quiz;
  /** The number key that opens it. The next one deletes it. */
  firstKey: number;
}

/** For the start page: a link back to an unfinished quiz, and a button that deletes it. */
export function ContinueQuiz({ quiz, firstKey }: ContinueQuizProps) {
  const { remove } = useSavedQuiz(quiz.mode);
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [openKey, deleteKey] = [String(firstKey), String(firstKey + 1)];
  const name = QUIZ_NAMES[quiz.mode];
  const place = `${quiz.position + 1} of ${quiz.questions.length}`;

  function deleteQuiz() {
    dialog.current?.close();
    remove();
  }

  return (
    <div className="continue-quiz">
      <Link to={QUIZ_PATHS[quiz.mode]} aria-keyshortcuts={openKey}>
        <KeyCap name={openKey} />
        Continue {name} <span>({place})</span>
      </Link>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-keyshortcuts={deleteKey}
        aria-label={`Delete the ${name}`}
        title={`Delete the ${name}`}
        onClick={() => dialog.current?.showModal()}
      >
        <KeyCap name={deleteKey} />
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 7l10 10M17 7L7 17" />
        </svg>
      </button>

      {/* Like a question of the quiz. The first choice gets the focus, so Enter keeps the quiz, and so
          does Escape: on the start page, a number and then Enter is quickly pressed by mistake. */}
      <dialog
        ref={dialog}
        className="delete-dialog"
        aria-labelledby={`${id}-question`}
        aria-describedby={`${id}-place`}
      >
        <h2 id={`${id}-question`}>
          Are you sure you want to delete your progress?
        </h2>
        <p id={`${id}-place`}>
          The {name} is at question {place}.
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
          onClick={deleteQuiz}
        >
          <KeyCap name="2" />
          Yes, delete it
        </button>
      </dialog>
    </div>
  );
}
