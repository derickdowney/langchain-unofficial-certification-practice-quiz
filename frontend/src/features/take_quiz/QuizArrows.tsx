import { KeyCap } from "@/shared/ui/KeyCap";

interface QuizArrowsProps {
  /** The question on screen, counted from 0. After the last one come the results. */
  shown: number;
  /** Where the quiz has got to, which is as far as → goes. */
  position: number;
  /** How many questions the quiz has. */
  total: number;
  onMove: (to: number) => void;
}

/**
 * For Practice Mode, always at the bottom left of the window: ← opens the question before this one, to
 * read it again. → is only there on an earlier question, and leads forward again.
 */
export function QuizArrows({
  shown,
  position,
  total,
  onMove,
}: QuizArrowsProps) {
  const arrow = (key: string, name: string, to: number) => (
    <button
      type="button"
      aria-keyshortcuts={key}
      aria-label={name}
      title={name}
      disabled={to < 0}
      onClick={() => onMove(to)}
    >
      <KeyCap name={key} />
    </button>
  );
  return (
    <div className="quiz-arrows">
      {arrow(
        "ArrowLeft",
        shown > 0 ? `Back to question ${shown}` : "Back",
        shown - 1,
      )}
      {shown < position &&
        arrow(
          "ArrowRight",
          shown + 1 < total
            ? `Forward to question ${shown + 2}`
            : "Forward to the results",
          shown + 1,
        )}
    </div>
  );
}
