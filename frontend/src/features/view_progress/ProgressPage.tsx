import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { knownOverTime } from "@/features/view_progress/logic";
import { ProgressCharts } from "@/features/view_progress/ProgressCharts";
import type { Attempt } from "@/shared/attempts/attempt";
import { describeAttempt } from "@/shared/attempts/describe";
import { FinishedAt } from "@/shared/attempts/FinishedAt";
import { useAttempts } from "@/shared/attempts/useAttempts";
import type { BankQuestion } from "@/shared/question_bank/bank";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";
import { KeyCap } from "@/shared/ui/KeyCap";

/** How many questions the visitor knows, and the score of each quiz, from the first quiz until now. */
export function ProgressPage() {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // So that screen readers notice the new page. It doesn't scroll, or the browser's Back button would
  // lose the place.
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);

  return (
    <main className="progress">
      <h1 ref={headingRef} tabIndex={-1}>
        Your progress
      </h1>
      <Link to="/" aria-keyshortcuts="1">
        <KeyCap name="1" />
        Back to the start
      </Link>
      <ProgressStatus />
    </main>
  );
}

function ProgressStatus() {
  const attempts = useAttempts();
  const state = useQuestionBank();
  if (attempts === undefined) {
    return null; // Reading them takes a few milliseconds.
  }
  if (attempts.length === 0) {
    return <p>Your history is empty.</p>;
  }
  if (state.status === "loading") {
    return <p>Loading the questions…</p>;
  }
  if (state.status === "error") {
    return (
      <>
        <p>The questions couldn't be loaded.</p>
        <button
          type="button"
          className="primary-button"
          aria-keyshortcuts="Enter"
          onClick={state.retry}
        >
          <KeyCap name="Enter" />
          Try again
        </button>
      </>
    );
  }
  return <Progress questions={state.bank.questions} attempts={attempts} />;
}

function Progress({
  questions,
  attempts,
}: {
  questions: readonly BankQuestion[];
  attempts: readonly Attempt[];
}) {
  const steps = useMemo(
    () => knownOverTime(questions, attempts),
    [questions, attempts],
  );
  const last = steps.length - 1;
  // The place in `steps`. At first it's the latest quiz, also if another tab finishes one.
  const [chosen, setChosen] = useState(Infinity);
  // The step under the mouse, which only looks at the charts.
  const [pointedAt, setPointedAt] = useState<number | null>(null);
  // A step can be gone, if another tab has cleared the history.
  const onSlider = Math.min(chosen, last);
  const shown = Math.min(pointedAt ?? chosen, last);
  const sliderRef = useRef<HTMLInputElement>(null);

  function choose(step: number) {
    setChosen(step);
    // The mouse may still be over the charts while the arrow keys move the slider.
    setPointedAt(null);
  }

  const total = questions.length;
  const { attempt, known, missed, unasked } = steps[shown];
  const knows = (step: number) =>
    `${step === last ? "You know" : "You knew"} ${steps[step].known} of ${total} questions`;

  /** All that the charts show about a step, for screen readers, which skip them. */
  function inWords(step: number): string {
    const { attempt, missed, unasked } = steps[step];
    return `${quizInWords(attempt)}. ${knows(step)}, ${missed} wrong last time, ${unasked} not asked yet`;
  }

  return (
    <>
      <h2>{knows(shown)}</h2>
      <ul className="progress-numbers">
        <li className="answer-right">
          <b>{known}</b> right last time
        </li>
        <li className="answer-wrong">
          <b>{missed}</b> wrong last time
        </li>
        <li>
          <b>{unasked}</b> not asked yet
        </li>
      </ul>
      <ProgressCharts
        steps={steps}
        total={total}
        shown={shown}
        onPoint={setPointedAt}
        onChoose={(step) => {
          choose(step);
          // So that the arrow keys go on from there: among many quizzes, a click is easily one off.
          sliderRef.current?.focus({ preventScroll: true });
        }}
      />
      <input
        ref={sliderRef}
        type="range"
        aria-label="Quiz"
        aria-valuetext={inWords(onSlider)}
        max={last}
        value={onSlider}
        onChange={(event) => choose(Number(event.target.value))}
      />
      <p className="progress-dates" aria-hidden="true">
        <span>{day(attempts.at(-1)!)}</span>
        <span>{day(attempts[0])}</span>
      </p>
      <p className="progress-quiz">
        {attempt ? <QuizLink attempt={attempt} /> : BEFORE}
      </p>
    </>
  );
}

const BEFORE = "Before the first quiz";

/** A quiz that leads to its results, with its score and when it was. */
function QuizLink({ attempt }: { attempt: Attempt }) {
  const { title, percent, correct, total } = describeAttempt(attempt);
  return (
    <>
      <Link to={`/history/${attempt.id}`} aria-keyshortcuts="2">
        <KeyCap name="2" />
        {title}
      </Link>{" "}
      <b>{percent}%</b>, {correct} of {total}, <FinishedAt attempt={attempt} />
    </>
  );
}

function quizInWords(attempt: Attempt | null): string {
  if (attempt === null) {
    return BEFORE;
  }
  const { title, percent } = describeAttempt(attempt);
  return `${title}, ${day(attempt)}, ${percent}%`;
}

/** The day a quiz was finished, in the visitor's own language and time zone. */
function day(attempt: Attempt): string {
  return new Date(attempt.finished_at).toLocaleDateString(undefined, {
    dateStyle: "medium",
  });
}
