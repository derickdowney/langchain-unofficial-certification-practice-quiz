import { memo } from "react";
import type { QuestionResult } from "@/features/review_results/logic";
import { showOpened } from "@/features/review_results/showOpened";
import type { BankChoice } from "@/shared/question_bank/bank";
import { MarkdownText } from "@/shared/ui/MarkdownText";

/** The same marks as on the question card. The class `choice-<mark>` gives the color. */
const MARKS = {
  right: "Your answer: correct",
  wrong: "Your answer: incorrect",
  missed: "Correct answer you missed",
};

/**
 * A question to skim. It opens to show its choices, with the visitor's answer and the correct one.
 * `memo`, because there can be hundreds, and none of them changes when a topic opens or closes.
 */
export const ReviewedQuestion = memo(function ReviewedQuestion({
  result: { question, selected, number, right },
}: {
  result: QuestionResult;
}) {
  return (
    <article className="reviewed-question">
      <details
        onToggle={({ currentTarget }) => {
          if (currentTarget.open) showOpened(currentTarget);
        }}
      >
        <summary>
          <h3>
            Question {number}:{" "}
            <span className={right ? "answer-right" : "answer-wrong"}>
              {right ? "Correct" : "Incorrect"}
            </span>
          </h3>
          <MarkdownText>{question.prompt}</MarkdownText>
        </summary>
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
      </details>
    </article>
  );
});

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
