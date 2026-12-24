import { useId, useRef } from "react";
import { Link } from "react-router";
import { QUIZ_NAMES, QUIZ_PATHS, type Quiz } from "@/features/take_quiz/logic";
import { useSavedQuiz } from "@/features/take_quiz/useSavedQuiz";

/** For the start page: a link back to an unfinished quiz, and a button that deletes it. */
export function ContinueQuiz({ quiz }: { quiz: Quiz }) {
  const { remove } = useSavedQuiz(quiz.mode);
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const name = QUIZ_NAMES[quiz.mode];
  const place = `${quiz.position + 1} of ${quiz.questions.length}`;

  function deleteQuiz() {
    dialog.current?.close();
    remove();
  }

  return (
    <div className="continue-quiz">
      <Link to={QUIZ_PATHS[quiz.mode]}>
        Continue {name} <span>({place})</span>
      </Link>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Delete the ${name}`}
        title={`Delete the ${name}`}
        onClick={() => dialog.current?.showModal()}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 7l10 10M17 7L7 17" />
        </svg>
      </button>

      {/* Like a question of the quiz. The first choice gets the focus, so Enter keeps the quiz, and so
          does Escape: on the start page, Enter is quickly pressed, because it starts a quiz. */}
      <dialog
        ref={dialog}
        className="delete-dialog"
        aria-labelledby={`${id}-question`}
        aria-describedby={`${id}-place`}
      >
        <h2 id={`${id}-question`}>
          Are you sure you want to delete this quiz?
        </h2>
        <p id={`${id}-place`}>
          The {name} is at question {place}.
        </p>
        <button
          type="button"
          className="choice"
          onClick={() => dialog.current?.close()}
        >
          No, keep it
        </button>
        <button type="button" className="choice" onClick={deleteQuiz}>
          Yes, delete it
        </button>
      </dialog>
    </div>
  );
}
