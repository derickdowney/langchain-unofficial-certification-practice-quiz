import {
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
import { Link } from "react-router";
import {
  describeSettings,
  examQuestions,
  matchingQuestions,
  missedQuestions,
  practiceQuestions,
  tagsInUse,
  toggleTag,
  topicTree,
  type QuizRequest,
} from "@/features/configure_quiz/logic";
import { TopicPicker } from "@/features/configure_quiz/TopicPicker";
import { useAttempts } from "@/shared/attempts/useAttempts";
import { SITE_NAME, SITE_STATUS } from "@/shared/disclaimer";
import type { QuestionBank } from "@/shared/question_bank/bank";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";
import {
  DEFAULT_SETTINGS,
  type PracticeSettings,
  type QuizMode,
} from "@/shared/quiz_settings";
import { KeyCap } from "@/shared/ui/KeyCap";

interface ConfigureQuizPageProps {
  /** Starts the quiz and opens it. Quizzes are another slice, so the host passes it in. */
  onStart: (request: QuizRequest) => void;
  /** Shown above the settings: each unfinished quiz, to continue or delete. */
  continueQuiz: ReactNode;
  /**
   * The settings' first number key. `continueQuiz` has the ones before it. The settings wait while
   * it's undefined, or their numbers would change as soon as the visitor sees them.
   */
  firstKey: number | undefined;
}

/** The start page: the mode, and in Practice Mode what to practice, in which order and how many. */
export function ConfigureQuizPage({
  onStart,
  continueQuiz,
  firstKey,
}: ConfigureQuizPageProps) {
  return (
    <main>
      <h1 className="site-title">{SITE_NAME}</h1>
      <p className="site-status">{SITE_STATUS}</p>
      {continueQuiz}
      <BankStatus onStart={onStart} firstKey={firstKey} />
    </main>
  );
}

function BankStatus({
  onStart,
  firstKey,
}: Pick<ConfigureQuizPageProps, "onStart" | "firstKey">) {
  const state = useQuestionBank();
  if (state.status === "loading" || firstKey === undefined) {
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
  return state.bank.questions.length === 0 ? (
    <p>There are no questions yet.</p>
  ) : (
    <QuizSetup bank={state.bank} onStart={onStart} firstKey={firstKey} />
  );
}

function QuizSetup({
  bank,
  onStart,
  firstKey,
}: {
  bank: QuestionBank;
  onStart: ConfigureQuizPageProps["onStart"];
  firstKey: number;
}) {
  const [mode, setMode] = useState<QuizMode>("practice");
  // Kept while Exam Mode is chosen, so switching back loses nothing.
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  // As typed, so that the field can hold "" or a number the browser won't accept.
  const [lengthText, setLengthText] = useState("");
  // Closed at first, so that the page starts out calm. Kept while Exam Mode is chosen, too.
  const [optionsOpen, setOptionsOpen] = useState(false);
  const tree = useMemo(() => topicTree(bank), [bank]);
  const tags = useMemo(() => tagsInUse(bank.questions), [bank]);
  const attempts = useAttempts();
  const missed = useMemo(
    () => missedQuestions(bank.questions, attempts ?? []),
    [bank, attempts],
  );
  const lastRowRef = useRef<HTMLDivElement>(null);
  const id = useId();

  const exam = mode === "exam";
  const historyKey = String(firstKey + (exam ? 2 : 3)); // An exam has no options, whose key is free.
  const chosen = describeSettings(settings);
  const onlyMissed = settings.only === "missed";
  const source = onlyMissed ? { ...bank, questions: missed } : bank;
  const matching = matchingQuestions(source.questions, settings).length;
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
    const firstOptions = panel.querySelector("fieldset");
    const lastRow = lastRowRef.current;
    if (!justOpened || !firstOptions || !lastRow) {
      return;
    }
    // On a phone, the last row covers what has just opened, as if nothing had happened. Otherwise the
    // page stays put: the browser opens the panel by itself to show a topic that Ctrl+F found.
    if (
      firstOptions.getBoundingClientRect().bottom >
      lastRow.getBoundingClientRect().top
    ) {
      panel.scrollIntoView();
    }
    // The line's key and the mouse leave the focus alone (useShortcuts). From here, Tab goes to the
    // first option.
    if (document.activeElement === document.body) {
      firstOptions.focus({ preventScroll: true });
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
            questions: practiceQuestions(source, settings),
          },
    );
  }

  return (
    <form className="quiz-setup" onSubmit={submit}>
      <fieldset className="quiz-modes" aria-label="Mode">
        {(
          [
            ["exam", "Exam Mode", "answers at the end"],
            ["practice", "Practice Mode", "answers as you go"],
          ] as const
        ).map(([value, name, description], index) => (
          <label key={value} className="setup-option">
            <KeyCap name={String(firstKey + index)} />
            <input
              type="radio"
              name={`${id}-mode`}
              aria-keyshortcuts={String(firstKey + index)}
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
          <summary aria-keyshortcuts={String(firstKey + 2)}>
            <KeyCap name={String(firstKey + 2)} />
            Practice options
            {chosen && (
              <>
                : <strong>{chosen}</strong>
              </>
            )}
          </summary>
          {/* Not before there is something to practice again. While it's ticked, it can always be unticked. */}
          {(missed.length > 0 || onlyMissed) && (
            <fieldset tabIndex={-1} aria-label="Questions">
              <label className="setup-option">
                <input
                  type="checkbox"
                  checked={onlyMissed}
                  onChange={() =>
                    change({ only: onlyMissed ? null : "missed" })
                  }
                />
                <span>
                  Only the ones I got wrong{" "}
                  <span className="question-count">({missed.length})</span>
                </span>
              </label>
            </fieldset>
          )}
          <fieldset tabIndex={-1}>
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
          {tags.length > 0 && (
            <fieldset>
              <legend>Tags</legend>
              <ul className="tag-list">
                {tags.map(({ tag, questionCount }) => (
                  <li key={tag}>
                    <label className="setup-option">
                      <input
                        type="checkbox"
                        checked={settings.tags.includes(tag)}
                        onChange={() =>
                          change({ tags: toggleTag(tags, settings.tags, tag) })
                        }
                      />
                      <span>
                        {tag}{" "}
                        <span className="question-count">
                          ({questionCount})
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}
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
          {count === 0
            ? "No question matches"
            : `${count} ${count === 1 ? "question" : "questions"}`}
        </p>
        <button
          type="submit"
          className="primary-button"
          disabled={count === 0}
          // With the options open, the page can be long, and Space scrolls it.
          aria-keyshortcuts={optionsOpen && !exam ? "Enter" : "Enter Space"}
        >
          <KeyCap name="Enter" />
          Start quiz
        </button>
      </div>
      {/* Before the first finished quiz, there would be nothing to see. */}
      {attempts !== undefined && attempts.length > 0 && (
        <p className="history-link">
          <Link to="/history" aria-keyshortcuts={historyKey}>
            <KeyCap name={historyKey} />
            Your history
          </Link>
        </p>
      )}
    </form>
  );
}
