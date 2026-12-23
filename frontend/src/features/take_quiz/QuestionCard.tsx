import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type SubmitEvent,
} from "react";
import { isCorrect } from "@/shared/grading";
import {
  EXAM_SECTIONS,
  type BankChoice,
  type BankQuestion,
} from "@/shared/question_bank/bank";
import { Explanation } from "@/shared/ui/Explanation";
import { KeyCap } from "@/shared/ui/KeyCap";
import { MarkdownText } from "@/shared/ui/MarkdownText";

/** What an answered question says about a choice. The class `choice-<mark>` gives the color. */
const MARKS = {
  chosen: "Your answer", // During an exam, which says no more until the results.
  right: "Your answer: correct",
  wrong: "Your answer: incorrect",
  missed: "Correct answer you missed",
};

interface QuestionCardProps {
  question: BankQuestion;
  number: number;
  total: number;
  /** The ids of the selected choices once the question is answered, otherwise null. */
  answer: readonly number[] | null;
  /** The ids of the choices ticked so far, in a multiple select question without an answer. */
  ticked: readonly number[];
  /** In Exam Mode: show the question's section, and nothing about right or wrong. */
  exam?: boolean;
  onTick: (ticked: number[]) => void;
  onAnswer: (selected: number[]) => void;
  onNext: () => void;
}

/** One question. Give it the question's id as its `key`, so each question starts fresh. */
export function QuestionCard({
  question,
  number,
  total,
  answer,
  ticked,
  exam = false,
  onTick,
  onAnswer,
  onNext,
}: QuestionCardProps) {
  const cardRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const multiple = question.type === "multiple_select";
  const answered = answer !== null;
  const wasAnswered = useRef(answered);

  // Otherwise the focus stays at the bottom, and screen readers don't notice the new question.
  // Scrolling is separate, because Safari often skips the scroll of focus() when the page gets
  // shorter. The heading then stays under the banner, or above the window.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "nearest" });
  }, []);

  // Answering disables the choices, which would lose the focus. Scrolling is separate, because
  // focus() doesn't scroll to a "Submit" button that has the focus already. A question that opens
  // with its answer, to be read again, stays at its heading.
  useEffect(() => {
    if (answered && !wasAnswered.current) {
      buttonRef.current?.focus({ preventScroll: true });
      showFeedback(cardRef.current);
    }
    wasAnswered.current = answered;
  }, [answered]);

  function tick(choiceId: number, checked: boolean) {
    const others = ticked.filter((other) => other !== choiceId);
    onTick(checked ? [...others, choiceId] : others);
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (answered) {
      onNext();
    } else {
      onAnswer([...ticked]);
    }
  }

  // An exam says nothing about right or wrong until the results.
  const feedback = answered && !exam;
  const right = feedback && isCorrect(question.choices, answer);
  const section = EXAM_SECTIONS.find(({ id }) => id === question.section);
  const buttonText = !answered
    ? "Submit"
    : number < total
      ? "Next question"
      : "See results";

  return (
    <form ref={cardRef} className="question-card" onSubmit={submit}>
      {exam && <p className="exam-section">Section: {section?.name}</p>}
      <h1 ref={headingRef} tabIndex={-1}>
        Question {number} of {total}
      </h1>
      <div id={`${id}-prompt`}>
        <MarkdownText>{question.prompt}</MarkdownText>
      </div>
      {multiple && <p>Select all that apply.</p>}
      <fieldset
        aria-labelledby={`${id}-prompt`}
        disabled={answered}
        onKeyDown={moveWithArrowKeys}
      >
        {question.choices.map((choice, index) => {
          const key = String(index + 1);
          const mark = answer && markOf(choice, answer, exam);
          const className = mark ? `choice choice-${mark}` : "choice";
          const content = (
            <>
              <MarkdownText>{choice.text}</MarkdownText>
              {mark && <span className="choice-mark">{MARKS[mark]}</span>}
            </>
          );
          return multiple ? (
            <label key={choice.id} className={className}>
              <KeyCap name={key} />
              <input
                type="checkbox"
                aria-keyshortcuts={key}
                // From the answer once there is one: after a refresh, `ticked` starts empty.
                checked={(answer ?? ticked).includes(choice.id)}
                onChange={(event) => tick(choice.id, event.target.checked)}
              />
              {content}
            </label>
          ) : (
            <button
              key={choice.id}
              type="button"
              className={className}
              aria-keyshortcuts={key}
              onClick={() => onAnswer([choice.id])}
            >
              <KeyCap name={key} />
              {content}
            </button>
          );
        })}
      </fieldset>
      <div className="answer-row">
        {/* Here from the start, so screen readers announce the text that appears in it. */}
        <p role="status" className="answer-status">
          {feedback && (
            <span className={right ? "answer-right" : "answer-wrong"}>
              {right ? "Correct" : "Incorrect"}
            </span>
          )}
        </p>
        <button
          ref={buttonRef}
          type="submit"
          className="primary-button"
          // Picking a choice submits it, so there is no Submit button. It still takes up its space, or
          // the page would jump when "Next question" appears. On a phone, that could then cover the
          // choice, right under the visitor's finger.
          style={{ visibility: multiple || answered ? "visible" : "hidden" }}
          disabled={!answered && ticked.length === 0}
          aria-keyshortcuts={answered ? "Enter Space" : "Enter"}
        >
          <KeyCap name="Enter" />
          {buttonText}
        </button>
      </div>
      {/* After the button in the page's order, so that a screen reader comes to it from there. On a phone,
          the CSS shows it above the button, which stays at the end of the window. */}
      {feedback && (
        <Explanation question={question} heading="h2" shortcut="E" />
      )}
    </form>
  );
}

/** An answered choice's mark, or null for none. An exam only marks what was picked. */
function markOf(
  choice: BankChoice,
  answer: readonly number[],
  exam: boolean,
): keyof typeof MARKS | null {
  const chosen = answer.includes(choice.id);
  if (exam) {
    return chosen ? "chosen" : null;
  }
  if (chosen) {
    return choice.correct ? "right" : "wrong";
  }
  return choice.correct ? "missed" : null;
}

/**
 * Moves the page just far enough to show what the answer has brought. Whatever comes last here is in view
 * even if not all of it fits, so the choices matter more than the explanation, and most of all the missed ones.
 */
function showFeedback(card: HTMLFormElement | null) {
  for (const part of [
    ".explanation",
    ".choice-chosen, .choice-right, .choice-wrong",
    ".choice-missed",
    ".primary-button",
  ]) {
    for (const element of card?.querySelectorAll(part) ?? []) {
      element.scrollIntoView({ block: "nearest" });
    }
  }
}

/** Up and Down move between the choices. They never pick one, because that could submit it. */
function moveWithArrowKeys(event: KeyboardEvent<HTMLFieldSetElement>) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  const choices = [...event.currentTarget.elements] as HTMLElement[];
  const current = choices.indexOf(event.target as HTMLElement);
  if (step === undefined || current === -1) {
    return;
  }
  event.preventDefault(); // Otherwise the page scrolls as well.
  // Scrolling is separate, because Firefox and Safari can leave the choice under the quiz's arrows.
  const next = choices.at((current + step) % choices.length);
  next?.focus({ preventScroll: true });
  next?.scrollIntoView({ block: "nearest" });
}
