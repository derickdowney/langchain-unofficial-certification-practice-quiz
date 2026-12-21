import { useId, useState } from "react";
import type { AnsweredQuestion } from "@/features/review_results/logic";
import { isCorrect } from "@/shared/grading";
import { MarkdownText } from "@/shared/ui/MarkdownText";

interface QuestionListProps {
  /** In quiz order, each with its choices in the order shown. */
  answered: readonly AnsweredQuestion[];
}

/** Every question with the visitor's answer and the correct one. */
export function QuestionList({ answered }: QuestionListProps) {
  const [onlyWrong, setOnlyWrong] = useState(false);
  const id = useId();
  // Numbered before filtering, so that each question keeps its number from the quiz.
  const questions = answered
    .map((item, index) => ({
      ...item,
      number: index + 1,
      right: isCorrect(item.question.choices, item.selected),
    }))
    .filter(({ right }) => !onlyWrong || !right);

  return (
    <section className="question-review" aria-labelledby={id}>
      <h2 id={id}>Every Question</h2>
      <label className="only-wrong">
        <input
          type="checkbox"
          checked={onlyWrong}
          onChange={(event) => setOnlyWrong(event.target.checked)}
        />
        Only show the ones I got wrong
      </label>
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
              const chosen = selected.includes(choice.id);
              const className = [
                "choice",
                chosen && "choice-chosen",
                choice.correct && "choice-correct",
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <li key={choice.id} className={className}>
                  <MarkdownText>{choice.text}</MarkdownText>
                  {(chosen || choice.correct) && (
                    <span className="choice-marks">
                      {choice.correct && <strong>Correct answer</strong>}
                      {chosen && <span>Your answer</span>}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </article>
      ))}
    </section>
  );
}
