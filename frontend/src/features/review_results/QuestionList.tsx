import { useState, type ToggleEvent } from "react";
import type { AnsweredQuestion } from "@/features/review_results/logic";
import { ResultsPanel } from "@/features/review_results/ResultsPanel";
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

interface QuestionListProps {
  /** In quiz order, each with its choices in the order shown. */
  answered: readonly AnsweredQuestion[];
}

/**
 * Every question of the quiz, to skim. Each opens by itself, to show the visitor's answer and the correct
 * one.
 */
export function QuestionList({ answered }: QuestionListProps) {
  const [onlyWrong, setOnlyWrong] = useState(false);
  // Numbered before filtering, so that each question keeps its number from the quiz.
  const all = answered.map((item, index) => ({
    ...item,
    number: index + 1,
    right: isCorrect(item.question.choices, item.selected),
  }));
  const wrong = all.filter(({ right }) => !right);
  const questions = onlyWrong ? wrong : all;

  return (
    <ResultsPanel title="Review Questions" shortcut="3">
      {/* A short practice quiz is often all right, and then this would leave nothing to see. */}
      {wrong.length > 0 && (
        <label className="only-wrong">
          <KeyCap name="4" />
          <input
            type="checkbox"
            aria-keyshortcuts="4"
            checked={onlyWrong}
            onChange={(event) => setOnlyWrong(event.target.checked)}
          />
          Only show the ones I got wrong
        </label>
      )}
      {questions.map(({ question, selected, number, right }) => (
        <article key={number} className="reviewed-question">
          <details onToggle={showChoices}>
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
      ))}
    </ResultsPanel>
  );
}

/** The choices of a question near the end of the window would open below it. */
function showChoices({
  currentTarget: question,
}: ToggleEvent<HTMLDetailsElement>) {
  if (question.open) question.scrollIntoView({ block: "nearest" });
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
