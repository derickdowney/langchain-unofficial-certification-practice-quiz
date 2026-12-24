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
import { Link } from "react-router";
import {
  describeSettings,
  isEverything,
  matchingQuestions,
  missedQuestions,
  quizQuestions,
  tagsInUse,
  toggleTag,
  topicTree,
  type QuizRequest,
} from "@/features/configure_quiz/logic";
import { ExamTopics } from "@/features/configure_quiz/ExamTopics";
import { OptionSection } from "@/features/configure_quiz/OptionSection";
import { TopicPicker } from "@/features/configure_quiz/TopicPicker";
import { useAttempts } from "@/shared/attempts/useAttempts";
import { SITE_NAME, SITE_STATUS } from "@/shared/disclaimer";
import type { QuestionBank } from "@/shared/question_bank/bank";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";
import {
  DEFAULT_SETTINGS,
  type QuizSettings,
  type QuizMode,
} from "@/shared/quiz_settings";
import { bestExams, hasEveryStar } from "@/shared/ranks";
import { KeyCap } from "@/shared/ui/KeyCap";

interface ConfigureQuizPageProps {
  /** Starts the quiz and opens it. Quizzes are another slice, so the host passes it in. */
  onStart: (request: QuizRequest) => void;
  /** For those who have a gold star for every topic. It's another slice as well. */
  minigame: { bestScore: number | null; onStart: () => void };
  /** The mode that is chosen at first. */
  firstMode?: QuizMode;
  /** Shown above the settings: each unfinished quiz, to continue or delete. */
  continueQuiz: ReactNode;
  /**
   * The settings' first number key. `continueQuiz` has the ones before it. The settings wait while
   * it's undefined, or their numbers would change as soon as the visitor sees them.
   */
  firstKey: number | undefined;
}

/** The start page: the mode, which topics to ask about, and in Practice Mode also in which order and how many. */
export function ConfigureQuizPage({
  continueQuiz,
  ...setup
}: ConfigureQuizPageProps) {
  return (
    <main>
      <h1 className="site-title">{SITE_NAME}</h1>
      <p className="site-status">{SITE_STATUS}</p>
      {continueQuiz}
      <BankStatus {...setup} />
    </main>
  );
}

type SetupProps = Omit<ConfigureQuizPageProps, "continueQuiz">;

function BankStatus({ firstKey, ...setup }: SetupProps) {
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
    <QuizSetup {...setup} bank={state.bank} firstKey={firstKey} />
  );
}

/** The groups of practice options, in the order on the page. */
const SECTIONS = ["Limit", "Order", "Tags", "Topics"];

function QuizSetup({
  bank,
  onStart,
  minigame,
  firstMode = "practice",
  firstKey,
}: SetupProps & { bank: QuestionBank; firstKey: number }) {
  const [mode, setMode] = useState(firstMode);
  // Each mode has a choice of its own, so switching back loses nothing.
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [examTopics, setExamTopics] = useState<string[][]>([]);
  // Instead of an exam, so never together with one of its topics.
  const [playing, setPlaying] = useState(false);
  // As typed, so that the field can hold "" or a number the browser won't accept.
  const [lengthText, setLengthText] = useState("");
  // Closed at first, so that the page starts out calm. Kept while Exam Mode is chosen, too.
  const [optionsOpen, setOptionsOpen] = useState(false);
  // The names of the sections in there that are closed, and the ids of the topics, which both modes
  // share. At first, only the sections are.
  const [closed, setClosed] = useState<readonly string[]>(SECTIONS);
  const tree = useMemo(() => topicTree(bank), [bank]);
  const tags = useMemo(() => tagsInUse(bank.questions), [bank]);
  const attempts = useAttempts();
  const missed = useMemo(
    () => missedQuestions(bank.questions, attempts ?? []),
    [bank, attempts],
  );
  const best = useMemo(() => bestExams(bank, attempts ?? []), [bank, attempts]);
  const lastRowRef = useRef<HTMLDivElement>(null);
  const id = useId();

  const exam = mode === "exam";
  const collapseKey = String(firstKey + 3);
  const hasMinigame = exam && hasEveryStar(best);
  const startsGame = hasMinigame && playing;
  // The keys count what is on the screen: only the open options have a "Collapse all", and only an exam can
  // have a minigame.
  const historyKey = firstKey + (hasMinigame || (optionsOpen && !exam) ? 4 : 3);
  // With two unfinished quizzes and one of those, all nine are taken.
  const progressKey = historyKey < 9 ? String(historyKey + 1) : undefined;
  const chosen = describeSettings(settings);
  const sections = SECTIONS.filter(
    (name) => name !== "Tags" || tags.length > 0,
  );
  const collapsed = sections.every((name) => closed.includes(name));
  const onlyMissed = settings.only === "missed";
  // An exam has only a choice of topics. All of them are saved as none, so that Nightmare Mode still is
  // one after the course has grown.
  const quizSettings: QuizSettings = exam
    ? {
        ...DEFAULT_SETTINGS,
        topics: isEverything(tree, examTopics) ? [] : examTopics,
      }
    : settings;
  const source = onlyMissed && !exam ? { ...bank, questions: missed } : bank;
  const matching = matchingQuestions(source.questions, quizSettings).length;
  // No topic means every topic, but an exam starts only once one is ticked.
  const count =
    exam && examTopics.length === 0
      ? 0
      : Math.min(matching, quizSettings.length ?? matching);

  function change(changes: Partial<QuizSettings>) {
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
    const options = panel.querySelector("fieldset");
    const firstSection = panel.querySelector("details");
    const lastRow = lastRowRef.current;
    if (!justOpened || !options || !firstSection || !lastRow) {
      return;
    }
    // On a phone, the last row covers what has just opened, as if nothing had happened. Otherwise the
    // page stays put: the browser opens the panel by itself to show a topic that Ctrl+F found.
    if (
      firstSection.getBoundingClientRect().bottom >
      lastRow.getBoundingClientRect().top
    ) {
      panel.scrollIntoView();
    }
    // The line's key and the mouse leave the focus alone (useShortcuts). From here, Tab goes to the
    // first option.
    if (document.activeElement === document.body) {
      options.focus({ preventScroll: true });
    }
  }

  function toggle(id: string, details: HTMLDetailsElement) {
    // The browser also reports what the first render and "Collapse all" have done.
    if (details.open !== closed.includes(id)) {
      return;
    }
    if (details.open) {
      setClosed((ids) => ids.filter((other) => other !== id));
      // The last row can cover what has just opened. A topic's own line is above its `details`.
      const opened = details.closest("li") ?? details;
      opened.scrollIntoView({ block: "nearest" });
    } else {
      setClosed((ids) => [...ids, id]);
    }
  }

  const section = (name: string) => ({
    name,
    open: !closed.includes(name),
    onToggle: (details: HTMLDetailsElement) => toggle(name, details),
  });

  // Where the number is out of sight, the browser can't show what is wrong with it, and "Start quiz" would
  // do nothing. It looks for the field right after this event, so everything around it must be open by then.
  function showRefusedNumber(event: InvalidEvent<HTMLInputElement>) {
    const field = event.currentTarget;
    // As if the visitor had clicked their lines, so `onToggle` updates the state.
    for (const details of document.querySelectorAll("details")) {
      if (details.contains(field)) details.open = true;
    }
    field.focus(); // Safari doesn't find the field without this.
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (startsGame) {
      minigame.onStart();
      return;
    }
    onStart({
      mode,
      bank,
      settings: quizSettings,
      questions: quizQuestions(source, quizSettings),
    });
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
      {exam ? (
        <ExamTopics
          tree={tree}
          chosen={examTopics}
          onChange={(topics) => {
            setExamTopics(topics);
            setPlaying(false);
          }}
          closed={closed}
          onToggle={toggle}
          questionCount={bank.questions.length}
          best={best}
          nightmareKey={String(firstKey + 2)}
        >
          {hasMinigame && (
            <label className="setup-option">
              <KeyCap name={String(firstKey + 3)} />
              <input
                type="checkbox"
                aria-keyshortcuts={String(firstKey + 3)}
                checked={playing}
                onChange={() => {
                  setPlaying(!playing);
                  setExamTopics([]);
                }}
              />
              <strong>Minigame</strong>
            </label>
          )}
        </ExamTopics>
      ) : (
        <details
          className="practice-options"
          open={optionsOpen}
          onToggle={toggleOptions}
        >
          <summary aria-keyshortcuts={String(firstKey + 2)}>
            <KeyCap name={String(firstKey + 2)} />
            Practice options
            {!optionsOpen && chosen && (
              <>
                : <strong>{chosen}</strong>
              </>
            )}
          </summary>
          <button
            type="button"
            className="collapse-all"
            aria-keyshortcuts={collapseKey}
            onClick={() => setClosed(collapsed ? [] : [...closed, ...sections])}
          >
            <KeyCap name={collapseKey} />
            {collapsed ? "Expand all" : "Collapse all"}
          </button>
          <fieldset tabIndex={-1} aria-label="Practice options">
            {/* Not before there is something to practice again. While it's ticked, it can always be unticked. */}
            {(missed.length > 0 || onlyMissed) && (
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
            )}
            <OptionSection
              {...section("Limit")}
              chosen={settings.length === null ? "" : inWords(settings.length)}
            >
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
            </OptionSection>
            <OptionSection
              {...section("Order")}
              chosen={settings.order === "by_topic" ? "by topic" : ""}
            >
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
            </OptionSection>
            {tags.length > 0 && (
              <OptionSection
                {...section("Tags")}
                chosen={inShort(settings.tags)}
              >
                <ul className="tag-list">
                  {tags.map(({ tag, questionCount }) => (
                    <li key={tag}>
                      <label className="setup-option">
                        <input
                          type="checkbox"
                          checked={settings.tags.includes(tag)}
                          onChange={() =>
                            change({
                              tags: toggleTag(tags, settings.tags, tag),
                            })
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
              </OptionSection>
            )}
            <OptionSection
              {...section("Topics")}
              chosen={inShort(settings.topics.map((path) => path.at(-1)!))}
              hint="Leave all empty to practice every topic."
            >
              <TopicPicker
                tree={tree}
                chosen={settings.topics}
                onChange={(topics) => change({ topics })}
                closed={closed}
                onToggle={toggle}
              />
            </OptionSection>
          </fieldset>
        </details>
      )}
      <div ref={lastRowRef} className="setup-start">
        <p role="status">
          {startsGame
            ? minigame.bestScore !== null && `Best score: ${minigame.bestScore}`
            : count > 0
              ? inWords(count)
              : exam
                ? "Choose a topic"
                : "No question matches"}
        </p>
        <button
          type="submit"
          className="primary-button"
          disabled={count === 0 && !startsGame}
          // With the topics or the options, the page can be long, and Space scrolls it.
          aria-keyshortcuts={exam || optionsOpen ? "Enter" : "Enter Space"}
        >
          <KeyCap name="Enter" />
          Start quiz
        </button>
      </div>
      {/* Before the first finished quiz, there would be nothing to see. */}
      {attempts !== undefined && attempts.length > 0 && (
        <p className="history-links">
          <Link to="/history" aria-keyshortcuts={String(historyKey)}>
            <KeyCap name={String(historyKey)} />
            Your history
          </Link>
          <Link to="/progress" aria-keyshortcuts={progressKey}>
            {progressKey && <KeyCap name={progressKey} />}
            Your progress
          </Link>
        </p>
      )}
    </form>
  );
}

function inWords(questionCount: number): string {
  return `${questionCount} ${questionCount === 1 ? "question" : "questions"}`;
}

/** The name of a single choice, or how many there are, for the line of a closed section. */
function inShort(names: readonly string[]): string {
  return names.length > 1 ? `${names.length} chosen` : (names[0] ?? "");
}
