import type { Quiz } from "@/features/take_quiz/logic";
import { KeyCap } from "@/shared/ui/KeyCap";

interface QuizArrowsProps {
  quiz: Quiz;
  /** The question on screen, counted from 0. After the last one come the results. */
  shown: number;
  onBack: () => void;
  onForward: () => void;
}

/**
 * For Practice Mode, always at the bottom left of the window: ← opens the question before this one, to
 * read it again, and → goes on, as soon as the question on screen has an answer.
 */
export function QuizArrows({
  quiz,
  shown,
  onBack,
  onForward,
}: QuizArrowsProps) {
  const total = quiz.questions.length;
  const back = shown > 0 ? `Back to question ${shown}` : "Back";
  const forward =
    shown + 1 < total
      ? `Forward to question ${shown + 2}`
      : "Forward to the results";
  // On a touch screen, → is only there on an earlier question (global.css).
  const lookingBack = shown < quiz.position;
  return (
    <div className={lookingBack ? "quiz-arrows looking-back" : "quiz-arrows"}>
      <Arrow
        shortcut="ArrowLeft"
        // The results also have a link "Back to the start", so there it says where it leads.
        name={shown < total ? "Back" : back}
        label={back}
        disabled={shown === 0}
        onClick={onBack}
      />
      {shown < total && (
        <Arrow
          shortcut="ArrowRight"
          name="Forward"
          label={forward}
          disabled={shown >= quiz.answers.length}
          onClick={onForward}
        />
      )}
    </div>
  );
}

interface ArrowProps {
  shortcut: string;
  /** What is next to the key. */
  name: string;
  /** The name with where it leads, for screen readers and while the mouse is on it. */
  label: string;
  disabled: boolean;
  onClick: () => void;
}

function Arrow({ shortcut, name, label, disabled, onClick }: ArrowProps) {
  return (
    <button
      type="button"
      aria-keyshortcuts={shortcut}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <KeyCap name={shortcut} />
      <span>{name}</span>
    </button>
  );
}
