import { memo } from "react";
import type { QuestionResult } from "@/features/review_results/logic";
import type { BankChoice } from "@/shared/question_bank/bank";
import { Explanation } from "@/shared/ui/Explanation";
import { FeedbackLink } from "@/shared/ui/FeedbackLink";
import { MarkdownText } from "@/shared/ui/MarkdownText";

/** The same marks as on the question card. The class `choice-<mark>` gives the color. */
const MARKS = {
  right: "Your answer: correct",
  wrong: "Your answer: incorrect",
  missed: "Correct answer you missed",
};

/**
 * A question to skim. It opens to show its choices, with the visitor's answer and the correct one. The
 * explanation below them has its own line to open.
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
        onToggle={({ target, currentTarget }) => {
          // Near the end of the window, it would open below it. React also reports here when the
          // explanation opens or closes, and then the page must stay where it is.
          if (target === currentTarget && currentTarget.open) {
            currentTarget.scrollIntoView({ block: "nearest" });
          }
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
        <Explanation question={question} heading="h4" />
        <FeedbackLink question={question} />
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
