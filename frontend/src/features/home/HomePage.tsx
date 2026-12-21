import { useEffect, useEffectEvent } from "react";
import { Link, useNavigate } from "react-router";
import { SITE_NAME } from "@/shared/disclaimer";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";

// Placeholder: task 5C replaces this page with the quiz setup screen.
export function HomePage() {
  return (
    <main>
      <h1>{SITE_NAME}</h1>
      <BankStatus />
    </main>
  );
}

function BankStatus() {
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
      return <ReadyToStart questionCount={state.bank.questions.length} />;
  }
}

function ReadyToStart({ questionCount }: { questionCount: number }) {
  const navigate = useNavigate();

  // Enter or Space starts the quiz, but only while nothing has the focus, which is where it goes
  // when the disclaimer closes. A focused link or button keeps its own keys, and keys held with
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
      void navigate("/quiz");
    }
  });
  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <p>{questionCount} questions ready</p>
      <Link to="/quiz">Start quiz</Link>
      <p className="keyboard-hint">
        Press Enter to start. Then answer with a choice's number, and press
        Enter for the next question.
      </p>
    </>
  );
}
