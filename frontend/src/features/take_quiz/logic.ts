import type { Attempt } from "@/shared/attempts/attempt";
import { isCorrect } from "@/shared/grading";
import type {
  BankQuestion,
  QuestionBank,
  QuestionType,
} from "@/shared/question_bank/bank";
import type { PracticeSettings, QuizMode } from "@/shared/quiz_settings";

/** Each mode's address. Each has its own saved quiz, so a refresh knows which to show. */
export const QUIZ_PATHS: Record<QuizMode, string> = {
  practice: "/quiz",
  exam: "/exam",
};

/** What the start page and its confirm call each mode's quiz. */
export const QUIZ_NAMES: Record<QuizMode, string> = {
  practice: "practice quiz",
  exam: "exam",
};

/**
 * What the setup screen asks for. `configure_quiz` declares the same type: slices don't import
 * each other, and TypeScript checks in the host that the two fit.
 */
export interface QuizRequest {
  mode: QuizMode;
  bank: QuestionBank;
  /** What the visitor chose, or `null` in Exam Mode, which has no choices. */
  settings: PracticeSettings | null;
  /** In quiz order, each with its choices in the order to show. */
  questions: BankQuestion[];
}

/** A quiz in progress. Plain data, so it can be saved as JSON. */
export interface Quiz {
  /** A random ID, which ties the quiz's traces together, and becomes its attempt's ID. */
  id: string;
  /** When it started, in UTC, e.g. `2026-12-16T21:43:42.000Z`. */
  startedAt: string;
  mode: QuizMode;
  bankVersion: string;
  /** What the visitor chose on the setup screen, or `null` in Exam Mode. */
  settings: PracticeSettings | null;
  /** Every topic's path, in course order. */
  topics: string[][];
  /** In quiz order, each with its choices in the order shown. */
  questions: BankQuestion[];
  /** `answers[i]` has the ids of the choices selected for `questions[i]`. */
  answers: number[][];
  /** The question on screen. The quiz is finished when this equals `questions.length`. */
  position: number;
}

/** A new quiz of the requested questions, as they are: the setup screen has shuffled them. */
export function startQuiz(
  id: string,
  startedAt: string,
  request: QuizRequest,
): Quiz {
  return {
    id,
    startedAt,
    mode: request.mode,
    bankVersion: request.bank.version,
    topics: request.bank.topics,
    settings: request.settings,
    questions: request.questions,
    answers: [],
    position: 0,
  };
}

export function isFinished(quiz: Quiz): boolean {
  return quiz.position >= quiz.questions.length;
}

/** Whether the question on screen has an answer. */
export function isAnswered(quiz: Quiz): boolean {
  return quiz.answers.length > quiz.position;
}

/** Record the answer to the question on screen. Its first answer counts. */
export function answerQuestion(quiz: Quiz, selected: readonly number[]): Quiz {
  if (isFinished(quiz) || isAnswered(quiz)) {
    return quiz;
  }
  return { ...quiz, answers: [...quiz.answers, [...selected]] };
}

/** Move on, but only once the question on screen is answered. */
export function nextQuestion(quiz: Quiz): Quiz {
  return isAnswered(quiz) ? { ...quiz, position: quiz.position + 1 } : quiz;
}

/** Each answered question with the ids of its selected choices, in quiz order. */
export function answeredQuestions(
  quiz: Quiz,
): { question: BankQuestion; selected: number[] }[] {
  return quiz.answers.map((selected, i) => ({
    question: quiz.questions[i],
    selected,
  }));
}

/** The finished quiz as an attempt, to save. */
export function toAttempt(quiz: Quiz, finishedAt: string): Attempt {
  return {
    id: quiz.id,
    mode: quiz.mode,
    settings: quiz.settings,
    bank_version: quiz.bankVersion,
    started_at: quiz.startedAt,
    finished_at: finishedAt,
    answers: answeredQuestions(quiz).map(({ question, selected }) => ({
      question_id: question.id,
      revision_id: question.revision_id,
      selected,
      correct: isCorrect(question.choices, selected),
    })),
  };
}

/** What the quiz's keys look at in a key press. A browser's KeyboardEvent has all of it. */
export interface KeyPress {
  key: string;
  code: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  /** Sent again because the key is held down. */
  repeat: boolean;
  /** Part of typing a character with an input method, as for Japanese. */
  isComposing: boolean;
}

/** What has the focus, among the things the keys must tell apart. */
export type Focused = "button" | "checkbox" | "other";

/** The question on screen, as far as the keys need to know. */
export interface CardState {
  type: QuestionType;
  choiceCount: number;
  answered: boolean;
  /** Only for multiple select: how many choices are ticked. */
  tickedCount: number;
}

/** `choice` is a position on screen, from 0. */
export type KeyAction =
  { action: "pick" | "toggle"; choice: number } | { action: "submit" | "next" };

/**
 * What a key does to the question on screen, or null for nothing. A number answers with the
 * choice in that place, or ticks it in multiple select, where Enter submits. Once the question is
 * answered, Enter or Space moves on.
 *
 * A focused button or link keeps its own Enter and Space, and a checkbox its own Space, or one
 * press could act twice. Keys held with Shift, Ctrl, Alt or Cmd belong to the browser.
 */
export function actionForKey(
  press: KeyPress,
  focused: Focused,
  card: CardState,
): KeyAction | null {
  const { shiftKey, ctrlKey, altKey, metaKey, repeat, isComposing } = press;
  if (shiftKey || ctrlKey || altKey || metaKey || repeat || isComposing) {
    return null;
  }
  const number = numberOf(press);
  if (number !== null) {
    if (card.answered || number > card.choiceCount) {
      return null;
    }
    const action = card.type === "multiple_select" ? "toggle" : "pick";
    return { action, choice: number - 1 };
  }
  if (press.key === "Enter" && focused !== "button") {
    if (card.answered) {
      return { action: "next" };
    }
    const canSubmit = card.type === "multiple_select" && card.tickedCount > 0;
    return canSubmit ? { action: "submit" } : null;
  }
  if (press.key === " " && focused === "other" && card.answered) {
    return { action: "next" };
  }
  return null;
}

/**
 * 1 to 9, from the character the key types or else from the key's place in the top row. Without
 * Shift, that row of a French keyboard types & é " ' ( - è _ ç. The keypad types digits only with
 * Num Lock on: otherwise its keys are arrows, which move between the choices.
 */
function numberOf({ key, code }: KeyPress): number | null {
  const digit = /^[1-9]$/.exec(key)?.[0] ?? /^Digit([1-9])$/.exec(code)?.[1];
  return digit === undefined ? null : Number(digit);
}

/** On every span of a quiz. The names are listed in plan/spec/observability.md. */
export function quizAttributes(quiz: Quiz) {
  const { settings } = quiz;
  const limit = settings?.length ?? null;
  return {
    "quiz.id": quiz.id,
    "quiz.mode": quiz.mode,
    // An exam has no settings: it asks everything, section by section.
    "quiz.order": settings?.order ?? "by_section",
    "quiz.topics":
      !settings || settings.topics.length === 0
        ? "all"
        : settings.topics.map((path) => path.join(" → ")).join("; "),
    // Left out without a limit, because a column in Honeycomb holds one type.
    ...(limit === null ? {} : { "quiz.max_questions": limit }),
    "quiz.question_count": quiz.questions.length,
    "bank.version": quiz.bankVersion,
  };
}
