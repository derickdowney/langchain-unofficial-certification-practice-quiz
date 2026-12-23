import { useEffect, useRef, useState } from "react";
import type { AnsweredQuestion } from "@/features/review_results/logic";
import { isCorrect } from "@/shared/grading";
import type { BankChoice } from "@/shared/question_bank/bank";
import { KeyCap } from "@/shared/ui/KeyCap";
import { MarkdownText } from "@/shared/ui/MarkdownText";

/** The same marks as on the question card. The class `choice-<mark>` gives the color. */
const MARKS = {
  right: "Your answer: correct",
  wrong: "Your answer: incorrect",
  missed: "Correct answer you missed",
};

/** The most that the arrows of a practice quiz cover at the end of the window, in pixels. */
const ARROWS_HEIGHT = 64;

interface QuestionListProps {
  /** In quiz order, each with its choices in the order shown. */
  answered: readonly AnsweredQuestion[];
}

/** Every question with the visitor's answer and the correct one, for visitors who open the panel. */
export function QuestionList({ answered }: QuestionListProps) {
  const [open, setOpen] = useState(false);
  const [onlyWrong, setOnlyWrong] = useState(false);
  const panelRef = useRef<HTMLDetailsElement>(null);
  // Numbered before filtering, so that each question keeps its number from the quiz.
  const all = answered.map((item, index) => ({
    ...item,
    number: index + 1,
    right: isCorrect(item.question.choices, item.selected),
  }));
  const wrong = all.filter(({ right }) => !right);
  // An exam has hundreds, which take a moment, so they wait until the panel is open.
  const questions = !open ? [] : onlyWrong ? wrong : all;

  // The panel is often at the end of the window, and the list would open below it, as if nothing had
  // happened. Otherwise the page stays put, or the line would move away from the mouse.
  useEffect(() => {
    const first = panelRef.current
      ?.querySelector("h3")
      ?.getBoundingClientRect();
    if (first && first.bottom > window.innerHeight - ARROWS_HEIGHT) {
      panelRef.current?.scrollIntoView();
    }
  }, [open]);

  return (
    <details ref={panelRef} className="question-review" open={open}>
      <summary
        aria-keyshortcuts="2" // 1 goes back to the start (ResultsSummary).
        onClick={(event) => {
          event.preventDefault(); // Otherwise the browser toggles it too, which closes it again.
          setOpen(!open);
        }}
      >
        <KeyCap name="2" />
        <h2>Review Questions</h2>
      </summary>
      {/* A short practice quiz is often all right, and then this would leave nothing to see. */}
      {open && wrong.length > 0 && (
        <label className="only-wrong">
          <KeyCap name="3" />
          <input
            type="checkbox"
            aria-keyshortcuts="3"
            checked={onlyWrong}
            onChange={(event) => setOnlyWrong(event.target.checked)}
          />
          Only show the ones I got wrong
        </label>
      )}
      {questions.map(({ question, selected, number, right }) => (
        <article key={number} className="reviewed-question">
          <h3>
            Question {number}:{" "}
            <span className={right ? "answer-right" : "answer-wrong"}>
              {right ? "Correct" : "Incorrect"}
            </span>
          </h3>
          <MarkdownText>{question.prompt}</MarkdownText>
          <ul className="review-choices">
            {question.choices.map((choice) => {
              const mark = markOf(choice, selected);
              return (
                <li
                  key={choice.id}
                  className={mark ? `choice choice-${mark}` : "choice"}
                >
                  <MarkdownText>{choice.text}</MarkdownText>
                  {mark && <span className="choice-mark">{MARKS[mark]}</span>}
                </li>
              );
            })}
          </ul>
        </article>
      ))}
    </details>
  );
}

/** A choice's mark, or null if it was neither picked nor correct. */
function markOf(
  choice: BankChoice,
  selected: readonly number[],
): keyof typeof MARKS | null {
  if (selected.includes(choice.id)) {
    return choice.correct ? "right" : "wrong";
  }
  return choice.correct ? "missed" : null;
}
