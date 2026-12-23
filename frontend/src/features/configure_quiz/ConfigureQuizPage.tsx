import {
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
  type InvalidEvent,
  type ReactNode,
  type SubmitEvent,
  type ToggleEvent,
} from "react";
import { flushSync } from "react-dom";
import {
  describeSettings,
  examQuestions,
  matchingQuestions,
  practiceQuestions,
  topicTree,
  type QuizRequest,
} from "@/features/configure_quiz/logic";
import { TopicPicker } from "@/features/configure_quiz/TopicPicker";
import { SITE_NAME, SITE_STATUS } from "@/shared/disclaimer";
import type { QuestionBank } from "@/shared/question_bank/bank";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";
import {
  DEFAULT_SETTINGS,
  type PracticeSettings,
  type QuizMode,
} from "@/shared/quiz_settings";

interface ConfigureQuizPageProps {
  /** Starts the quiz and opens it. Quizzes are another slice, so the host passes it in. */
  onStart: (request: QuizRequest) => void;
  /** Shown above the settings: a way back to an unfinished quiz, if there is one. */
  continueQuiz: ReactNode;
}

/** The start page: the mode, and in Practice Mode what to practice, in which order and how many. */
export function ConfigureQuizPage({
  onStart,
  continueQuiz,
}: ConfigureQuizPageProps) {
  return (
    <main>
      <header className="site-header">
        <Logo />
        <div>
          <h1 className="site-title">{SITE_NAME}</h1>
          <p className="site-status">{SITE_STATUS}</p>
        </div>
      </header>
      {continueQuiz}
      <BankStatus onStart={onStart} />
    </main>
  );
}

/**
 * The letter "u", as a hole in a block. Both take the colors of the theme that way. Only decoration,
 * so screen readers skip it. plan/spec/design.md says where the letter is from.
 */
function Logo() {
  return (
    <svg className="site-logo" viewBox="0 0 28 28" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M2 0h24a2 2 0 0 1 2 2v24a2 2 0 0 1-2 2h-24a2 2 0 0 1-2-2v-24a2 2 0 0 1 2-2zM9 5.5h2v1h1v12h4v-9h-2v-2h2v-1h1v-1h2v1h1v1h2v2h-2v9h2v1h-1v1h-1v1h-1v1h-3v-2h-3v1h-1v1h-3v-2h-3v-2h2v-9h-2v-1h1v-1h1v-1h1v-1z"
      />
    </svg>
  );
}

function BankStatus({ onStart }: Pick<ConfigureQuizPageProps, "onStart">) {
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
        <QuizSetup bank={state.bank} onStart={onStart} />
      );
  }
}

function QuizSetup({
  bank,
  onStart,
}: Pick<ConfigureQuizPageProps, "onStart"> & { bank: QuestionBank }) {
  const [mode, setMode] = useState<QuizMode>("practice");
  // Kept while Exam Mode is chosen, so switching back loses nothing.
  const [settings, setSettings] = useState<PracticeSettings>(DEFAULT_SETTINGS);
  // As typed, so that the field can hold "" or a number the browser won't accept.
  const [lengthText, setLengthText] = useState("");
  // Closed at first, so that the page starts out calm. Kept while Exam Mode is chosen, too.
  const [optionsOpen, setOptionsOpen] = useState(false);
  const tree = useMemo(() => topicTree(bank), [bank]);
  const formRef = useRef<HTMLFormElement>(null);
  const lastRowRef = useRef<HTMLDivElement>(null);
  const id = useId();

  const exam = mode === "exam";
  const matching = matchingQuestions(bank.questions, settings).length;
  const count = exam
    ? bank.questions.length
    : Math.min(matching, settings.length ?? matching);

  function change(changes: Partial<PracticeSettings>) {
    setSettings({ ...settings, ...changes });
  }

  function changeLength(text: string) {
    setLengthText(text);
    const length = Number(text);
    // The browser refuses the others when the form is sent: it has `min` and the default `step`.
    change({
      length:
        text !== "" && Number.isInteger(length) && length >= 1 ? length : null,
    });
  }

  function toggleOptions(event: ToggleEvent<HTMLDetailsElement>) {
    const panel = event.currentTarget;
    const justOpened = panel.open && !optionsOpen; // Not when it's back from Exam Mode.
    setOptionsOpen(panel.open);
    // On a phone, the last row covers what has just opened, as if nothing had happened. Otherwise the
    // page stays put: the browser opens the panel by itself to show a topic that Ctrl+F found.
    const firstOptions = panel
      .querySelector("fieldset")
      ?.getBoundingClientRect();
    const lastRow = lastRowRef.current?.getBoundingClientRect();
    if (
      justOpened &&
      firstOptions &&
      lastRow &&
      firstOptions.bottom > lastRow.top
    ) {
      panel.scrollIntoView();
    }
  }

  // In a closed panel, the browser can't show what is wrong with the number, and "Start quiz" would
  // do nothing. It looks for the field right after this event, so the panel must be open by then.
  function showRefusedNumber(event: InvalidEvent<HTMLInputElement>) {
    flushSync(() => setOptionsOpen(true));
    event.currentTarget.focus(); // Safari doesn't find the field without this.
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    onStart(
      exam
        ? { mode, bank, settings: null, questions: examQuestions(bank) }
        : {
            mode,
            bank,
            settings,
            questions: practiceQuestions(bank, settings),
          },
    );
  }

  // Enter or Space starts the quiz, but only while nothing has the focus, which is where it goes
  // when the disclaimer closes. A focused control keeps its own keys, and keys held with Shift,
  // Ctrl, Alt or Cmd belong to the browser. The quiz's own keys follow the same rules.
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
      formRef.current?.requestSubmit(); // Which checks the number first, as a click would.
    }
  });
  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <form ref={formRef} className="quiz-setup" onSubmit={submit}>
      <p className="keyboard-hint">
        Press Enter to start. Then answer with a choice's number, and press
        Enter for the next question.
      </p>
      <fieldset>
        <legend>Mode</legend>
        {(
          [
            [
              "practice",
              "Practice Mode",
              "choose what to work on, and see after each answer whether it was right.",
            ],
            [
              "exam",
              "Exam Mode",
              "every question, in four sections: Build, Test, Deploy and Monitor. The answers come at the end.",
            ],
          ] as const
        ).map(([value, name, description]) => (
          <label key={value} className="setup-option">
            <input
              type="radio"
              name={`${id}-mode`}
              checked={mode === value}
              onChange={() => setMode(value)}
            />
            <span>
              <strong>{name}</strong>: {description}
            </span>
          </label>
        ))}
      </fieldset>
      {!exam && (
        <details
          className="practice-options"
          open={optionsOpen}
          onToggle={toggleOptions}
        >
          <summary>
            <strong>Practice options</strong>: {describeSettings(settings)}
          </summary>
          <fieldset>
            <legend>Order</legend>
            {(
              [
                ["shuffled", "Shuffled"],
                ["by_topic", "By topic, in course order"],
              ] as const
            ).map(([order, label]) => (
              <label key={order} className="setup-option">
                <input
                  type="radio"
                  name={`${id}-order`}
                  checked={settings.order === order}
                  onChange={() => change({ order })}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <label className="setup-length">
            How many questions at most?
            <input
              type="number"
              min={1}
              placeholder="All"
              value={lengthText}
              onChange={(event) => changeLength(event.target.value)}
              onInvalid={showRefusedNumber}
            />
          </label>
          <fieldset aria-describedby={`${id}-topics`}>
            <legend>Topics</legend>
            <p id={`${id}-topics`}>
              Leave them all empty to practice every topic.
            </p>
            <TopicPicker
              tree={tree}
              chosen={settings.topics}
              onChange={(topics) => change({ topics })}
            />
          </fieldset>
        </details>
      )}
      <div ref={lastRowRef} className="setup-start">
        <p role="status">
          {count} {count === 1 ? "question" : "questions"}
        </p>
        <button type="submit" className="primary-button">
          Start quiz
        </button>
      </div>
    </form>
  );
}
