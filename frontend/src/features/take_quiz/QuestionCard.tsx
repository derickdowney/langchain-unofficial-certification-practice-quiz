import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type SubmitEvent,
} from "react";
import { actionForKey, type Focused } from "@/features/take_quiz/logic";
import { isCorrect } from "@/shared/grading";
import {
  EXAM_SECTIONS,
  type BankChoice,
  type BankQuestion,
} from "@/shared/question_bank/bank";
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
  /** In Exam Mode: show the question's section, and nothing about right or wrong. */
  exam?: boolean;
  onAnswer: (selected: number[]) => void;
  onNext: () => void;
}

/** One question. Give it the question's id as its `key`, so each question starts fresh. */
export function QuestionCard({
  question,
  number,
  total,
  answer,
  exam = false,
  onAnswer,
  onNext,
}: QuestionCardProps) {
  // Only for multiple select: the choices ticked so far.
  const [selected, setSelected] = useState<number[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const multiple = question.type === "multiple_select";
  const answered = answer !== null;

  // Otherwise the focus stays at the bottom, and screen readers don't notice the new question.
  // Scrolling is separate, because Safari often skips the scroll of focus() when the page gets
  // shorter. The heading then stays under the banner, or above the window.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "nearest" });
  }, []);

  // Answering disables the choices, which would lose the focus. Scrolling is separate, because
  // focus() doesn't scroll to a "Submit" button that has the focus already.
  useEffect(() => {
    if (answered) {
      buttonRef.current?.focus({ preventScroll: true });
      buttonRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [answered]);

  function tick(choiceId: number, checked: boolean) {
    const others = selected.filter((other) => other !== choiceId);
    setSelected(checked ? [...others, choiceId] : others);
  }

  // On the whole window, so that the keys also work when nothing has the focus.
  const onKeyDown = useEffectEvent((event: globalThis.KeyboardEvent) => {
    const focused = formRef.current && focusedHere(formRef.current);
    if (!focused || event.defaultPrevented) {
      return;
    }
    const action = actionForKey(event, focused, {
      type: question.type,
      choiceCount: question.choices.length,
      answered,
      tickedCount: selected.length,
    });
    if (action === null) {
      return;
    }
    // Otherwise the browser acts on the key as well, once React has moved the focus to "Next
    // question": the Enter that submits would press that button too. Space would scroll the page.
    event.preventDefault();
    switch (action.action) {
      case "pick":
        onAnswer([question.choices[action.choice].id]);
        break;
      case "toggle": {
        const choiceId = question.choices[action.choice].id;
        tick(choiceId, !selected.includes(choiceId));
        break;
      }
      case "submit":
        onAnswer(selected);
        break;
      case "next":
        onNext();
        break;
    }
  });
  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (answered) {
      onNext();
    } else {
      onAnswer(selected);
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
    <form ref={formRef} className="question-card" onSubmit={submit}>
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
          // Hidden from screen readers, which get aria-keyshortcuts instead and keep the
          // choice's name as it was.
          const number = <kbd aria-hidden="true">{key}</kbd>;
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
              {number}
              <input
                type="checkbox"
                aria-keyshortcuts={key}
                // From the answer once there is one: after a refresh, `selected` starts empty.
                checked={(answer ?? selected).includes(choice.id)}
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
              {number}
              {content}
            </button>
          );
        })}
      </fieldset>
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
        // Picking a choice submits it, so there is no Submit button. It still takes up its space,
        // or the page would jump when "Next question" appears.
        style={{ visibility: multiple || answered ? "visible" : "hidden" }}
        disabled={!answered && selected.length === 0}
        aria-keyshortcuts="Enter"
      >
        {buttonText}
      </button>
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
 * What has the focus, or null when the keys must leave the page alone: while a dialog is open, or
 * while the focus is outside this question, such as on the banner's button. Single-key shortcuts
 * that work everywhere get set off by speech input (WCAG 2.1.4). Nothing having the focus counts
 * as here: that's where it goes when the disclaimer closes. The card has no text field, so the
 * keys never act while one has the focus.
 */
function focusedHere(card: HTMLFormElement): Focused | null {
  const focused = document.activeElement;
  if (document.querySelector("dialog[open]")) {
    return null;
  }
  if (focused === null || focused === document.body) {
    return "other";
  }
  if (!card.contains(focused)) {
    return null;
  }
  if (focused.matches("button, a[href]")) {
    return "button";
  }
  return focused.matches("input[type=checkbox]") ? "checkbox" : "other";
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
  choices.at((current + step) % choices.length)?.focus();
}
