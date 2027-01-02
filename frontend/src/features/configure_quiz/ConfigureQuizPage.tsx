import {
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type SubmitEvent,
} from "react";
import { Link } from "react-router";
import { ExamTopics } from "@/features/configure_quiz/ExamTopics";
import {
  inWords,
  isEverything,
  matchingQuestions,
  missedQuestions,
  quizQuestions,
  SECTIONS,
  tagsInUse,
  topicTree,
  type QuizRequest,
} from "@/features/configure_quiz/logic";
import { PracticeOptions } from "@/features/configure_quiz/PracticeOptions";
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
  /** The way to sign in, or to sign out. It's below "Start quiz", after the links to the history. */
  accountControl: ReactNode;
  /** There are quizzes that could move into the account. The history page has the button for it, so it's there then. */
  hasQuizzesToMove?: boolean;
  /** Shown at the top: that signing in didn't work, or that the account was deleted or is full. */
  notice?: ReactNode;
  /**
   * Shown above the settings: each unfinished quiz, to continue or delete. The settings wait while it's
   * undefined, or "Start quiz" could replace one of them without asking.
   */
  continueQuiz: ReactNode;
}

/** The start page: the mode, which topics to ask about, and in Practice Mode also in which order and how many. */
export function ConfigureQuizPage({
  notice,
  continueQuiz,
  ...setup
}: ConfigureQuizPageProps) {
  return (
    <main>
      <h1 className="site-title">{SITE_NAME}</h1>
      <p className="site-status">{SITE_STATUS}</p>
      {notice}
      {/* The place is always there, with and without an account, so that nothing below it ever moves. */}
      <div className="unfinished-quizzes">{continueQuiz}</div>
      <BankStatus {...setup} waiting={continueQuiz === undefined} />
    </main>
  );
}

type SetupProps = Omit<ConfigureQuizPageProps, "notice" | "continueQuiz">;

function BankStatus({ waiting, ...setup }: SetupProps & { waiting: boolean }) {
  const state = useQuestionBank();
  if (state.status === "loading" || waiting) {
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
  return state.bank.questions.length === 0 ? (
    <p>There are no questions yet.</p>
  ) : (
    <QuizSetup {...setup} bank={state.bank} />
  );
}

function QuizSetup({
  bank,
  onStart,
  minigame,
  firstMode = "practice",
  accountControl,
  hasQuizzesToMove = false,
}: SetupProps & { bank: QuestionBank }) {
  const [mode, setMode] = useState(firstMode);
  // Each mode has a choice of its own, so switching back loses nothing.
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [examTopics, setExamTopics] = useState<string[][]>([]);
  // Instead of an exam, so never together with one of its topics.
  const [playing, setPlaying] = useState(false);
  // The names of the practice options' sections that are closed, and the ids of the topics, which both
  // modes share. At first, only the sections are.
  const [closed, setClosed] = useState<readonly string[]>(SECTIONS);
  const tree = useMemo(() => topicTree(bank), [bank]);
  const tags = useMemo(() => tagsInUse(bank.questions), [bank]);
  const history = useAttempts();
  const attempts = history?.status === "ready" ? history.data : undefined;
  const missed = useMemo(
    () => missedQuestions(bank.questions, attempts ?? []),
    [bank, attempts],
  );
  const best = useMemo(() => bestExams(bank, attempts ?? []), [bank, attempts]);
  const lastRowRef = useRef<HTMLDivElement>(null);
  const id = useId();

  // Before the first finished quiz, there would be nothing to see. But if the account's quizzes couldn't be
  // loaded, it's there that the visitor learns of it, and can try again.
  const hasHistory = history?.status === "error" || !!attempts?.length;
  const exam = mode === "exam";
  const startsGame = exam && playing && hasEveryStar(best);
  // An exam has only a choice of topics. All of them are saved as none, which is how the history knows an
  // exam of every topic.
  const quizSettings: QuizSettings = exam
    ? {
        ...DEFAULT_SETTINGS,
        topics: isEverything(tree, examTopics) ? [] : examTopics,
      }
    : settings;
  const source =
    settings.only === "missed" && !exam ? { ...bank, questions: missed } : bank;
  const matching = matchingQuestions(source.questions, quizSettings).length;
  // No topic means every topic, but an exam starts only once one is ticked.
  const count =
    exam && examTopics.length === 0
      ? 0
      : Math.min(matching, quizSettings.length ?? matching);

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

  const modeOption = (value: QuizMode, name: string, description: string) => (
    <label className="setup-option">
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
  );

  return (
    <form className="quiz-setup" onSubmit={submit}>
      <fieldset className="quiz-modes" aria-label="Mode">
        {modeOption("exam", "Exam Mode", "answers at the end")}
        <ExamTopics
          shown={exam}
          tree={tree}
          chosen={examTopics}
          onChange={(topics) => {
            setExamTopics(topics);
            setPlaying(false);
          }}
          closed={closed}
          onToggle={toggle}
          best={best}
          playing={playing}
          onPlayingChange={(value) => {
            setPlaying(value);
            setExamTopics([]);
          }}
          lastRow={lastRowRef}
        />
        {modeOption("practice", "Practice Mode", "answers as you go")}
        <PracticeOptions
          shown={!exam}
          settings={settings}
          onChange={(changes) => setSettings({ ...settings, ...changes })}
          tree={tree}
          tags={tags}
          missedCount={missed.length}
          closed={closed}
          onClosedChange={setClosed}
          onToggle={toggle}
          lastRow={lastRowRef}
        />
      </fieldset>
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
        {/* The only key on this page. Everything else here is for the mouse. */}
        <button
          type="submit"
          className="primary-button"
          disabled={count === 0 && !startsGame}
          aria-keyshortcuts="Enter"
        >
          <KeyCap name="Enter" />
          Start quiz
        </button>
      </div>
      {history && (
        <p className="history-links">
          {(hasHistory || hasQuizzesToMove) && (
            <Link to="/history">Your history</Link>
          )}
          {hasHistory && <Link to="/progress">Your progress</Link>}
          {accountControl}
        </p>
      )}
    </form>
  );
}
