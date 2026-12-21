import { useEffect, useEffectEvent, type ReactNode } from "react";
import { SITE_NAME } from "@/shared/disclaimer";
import type { QuestionBank } from "@/shared/question_bank/bank";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";

interface HomePageProps {
  /** Starts a quiz from the bank and opens it. Quizzes are another slice, so the host passes it. */
  onStart: (bank: QuestionBank) => void;
  /** Shown above the start button: a way back to an unfinished quiz, if there is one. */
  continueQuiz: ReactNode;
}

// Placeholder: task 5C replaces this page with the quiz setup screen.
export function HomePage({ onStart, continueQuiz }: HomePageProps) {
  return (
    <main>
      <h1>{SITE_NAME}</h1>
      {continueQuiz}
      <BankStatus onStart={onStart} />
    </main>
  );
}

function BankStatus({ onStart }: Pick<HomePageProps, "onStart">) {
  const state = useQuestionBank();
  switch (state.status) {
    case "loading":
      return <p>Loading the questions…</p>;
    case "error":
      return (
        <>
          <p>The questions couldn't be loaded.</p>
          <button type="button" onClick={state.retry}>
            Try again
          </button>
        </>
      );
    case "ready":
      return state.bank.questions.length === 0 ? (
        <p>There are no questions yet.</p>
      ) : (
        <ReadyToStart bank={state.bank} onStart={onStart} />
      );
  }
}

function ReadyToStart({
  bank,
  onStart,
}: Pick<HomePageProps, "onStart"> & { bank: QuestionBank }) {
  // Enter or Space starts the quiz, but only while nothing has the focus, which is where it goes
  // when the disclaimer closes. A focused button or link keeps its own keys, and keys held with
  // Shift, Ctrl, Alt or Cmd belong to the browser. The quiz's own keys follow the same rules.
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const focused = document.activeElement;
    const starts =
      (event.key === "Enter" || event.key === " ") &&
      !(event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) &&
      !(event.repeat || event.isComposing || event.defaultPrevented) &&
      (focused === null || focused === document.body) &&
      !document.querySelector("dialog[open]");
    if (starts) {
      event.preventDefault(); // Space would scroll the page.
      onStart(bank);
    }
  });
  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <p>{bank.questions.length} questions ready</p>
      <button
        type="button"
        className="primary-button"
        onClick={() => onStart(bank)}
      >
        Start quiz
      </button>
      <p className="keyboard-hint">
        Press Enter to start. Then answer with a choice's number, and press
        Enter for the next question.
      </p>
    </>
  );
}
