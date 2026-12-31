import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import {
  day,
  flatten,
  knownOverTime,
  progressByTopic,
  questionsIn,
  quizzesAbout,
} from "@/features/view_progress/logic";
import { ProgressCharts } from "@/features/view_progress/ProgressCharts";
import { QuestionList } from "@/features/view_progress/QuestionList";
import { TopicSelect } from "@/features/view_progress/TopicSelect";
import { useEntryState } from "@/features/view_progress/useEntryState";
import type { Attempt } from "@/shared/attempts/attempt";
import { describeAttempt } from "@/shared/attempts/describe";
import { FinishedAt } from "@/shared/attempts/FinishedAt";
import { HistoryNotLoaded } from "@/shared/attempts/HistoryNotLoaded";
import { useAttempts } from "@/shared/attempts/useAttempts";
import type { BankQuestion, QuestionBank } from "@/shared/question_bank/bank";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";

/**
 * How many questions the visitor knows, and the score of each quiz, from the first quiz until now. And below that,
 * every question with its answers.
 */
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
      <Link to="/">Back to the start</Link>
      <ProgressStatus />
    </main>
  );
}

function ProgressStatus() {
  const history = useAttempts();
  const state = useQuestionBank();
  if (history === undefined) {
    return null; // Reading it takes a few milliseconds.
  }
  if (history.status !== "ready") {
    return <HistoryNotLoaded state={history} />;
  }
  const attempts = history.data;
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
        <button type="button" className="primary-button" onClick={state.retry}>
          Try again
        </button>
      </>
    );
  }
  return <Progress bank={state.bank} attempts={attempts} />;
}

/** One choice of topic for the whole page. */
function Progress({
  bank,
  attempts,
}: {
  bank: QuestionBank;
  attempts: readonly Attempt[];
}) {
  const all = useMemo(() => progressByTopic(bank, attempts), [bank, attempts]);
  const [chosen, setChosen] = useEntryState("topic", "");
  // A newer version of the questions can lack the chosen topic.
  const topic = flatten(all).find(({ topic }) => topic.id === chosen)?.topic;
  const { topics, questions, quizzes } = useMemo(() => {
    if (!topic) {
      return { topics: all, questions: bank.questions, quizzes: attempts };
    }
    const topics = topic.questions.length > 0 ? [topic] : topic.subtopics;
    const questions = questionsIn(topics).map(({ question }) => question);
    return { topics, questions, quizzes: quizzesAbout(questions, attempts) };
  }, [all, topic, bank, attempts]);

  return (
    <>
      <TopicSelect topics={all} chosen={topic} onChoose={setChosen} />
      {/* Another topic has other quizzes, so the slider starts again at the latest one. */}
      <KnownOverTime
        key={topic?.id}
        questions={questions}
        attempts={quizzes}
        where={topic ? " in this topic" : ""}
      />
      <QuestionList about={topic?.id ?? ""} topics={topics} />
    </>
  );
}

interface KnownOverTimeProps {
  questions: readonly BankQuestion[];
  /** The quizzes that asked any of them, the newest first. */
  attempts: readonly Attempt[];
  /** Said after each score: " in this topic", or nothing if it's the one of the whole quiz. */
  where: string;
}

function KnownOverTime({ questions, attempts, where }: KnownOverTimeProps) {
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
    return `${quizInWords(attempt, where)}. ${knows(step)}, ${missed} wrong last time, ${unasked} not asked yet`;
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
      {/* No quiz has asked about some topics yet. */}
      {last > 0 && (
        <>
          <ProgressCharts
            steps={steps}
            total={total}
            shown={shown}
            where={where}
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
            {attempt ? <QuizLink attempt={attempt} where={where} /> : BEFORE}
          </p>
        </>
      )}
    </>
  );
}

const BEFORE = "Before the first quiz";

/** A quiz that leads to its results, with its score and when it was. */
function QuizLink({ attempt, where }: { attempt: Attempt; where: string }) {
  const { title, percent, correct, total } = describeAttempt(attempt);
  return (
    <>
      <Link to={`/history/${attempt.id}`}>{title}</Link> <b>{percent}%</b>,{" "}
      {correct} of {total}
      {where}, <FinishedAt attempt={attempt} />
    </>
  );
}

function quizInWords(attempt: Attempt | null, where: string): string {
  if (attempt === null) {
    return BEFORE;
  }
  const { title, percent } = describeAttempt(attempt);
  return `${title}, ${day(attempt)}, ${percent}%${where}`;
}
