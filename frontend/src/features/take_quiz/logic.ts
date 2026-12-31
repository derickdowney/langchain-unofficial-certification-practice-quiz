import {
  givenAnswers,
  type AccountQuiz,
  type Attempt,
} from "@/shared/attempts/attempt";
import { isCorrect } from "@/shared/grading";
import type { BankQuestion, QuestionBank } from "@/shared/question_bank/bank";
import type { QuizSettings, QuizMode } from "@/shared/quiz_settings";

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
  /** What the visitor chose. */
  settings: QuizSettings;
  /** In quiz order, each with its choices in the order to show. */
  questions: BankQuestion[];
}

/** A quiz in progress. Plain data, so it can be saved as JSON. */
export interface Quiz {
  /** A random ID, which ties the quiz's traces together, and becomes its attempt's ID. */
  id: string;
  /** When it started, in UTC, e.g. `2026-12-16T21:43:42.000Z`. */
  startedAt: string;
  /** When the last question got its answer. A quiz that an older version of the app has finished lacks it. */
  finishedAt?: string;
  mode: QuizMode;
  bankVersion: string;
  /** `null` in an exam from before visitors could choose its topics. */
  settings: QuizSettings | null;
  /** Every topic's path, in course order. */
  topics: string[][];
  /** In quiz order, each with its choices in the order shown. */
  questions: BankQuestion[];
  /** `answers[i]` has the ids of the choices selected for `questions[i]`. */
  answers: number[][];
  /**
   * The current question. In Practice Mode, an earlier one can be on screen. The quiz is finished when
   * this equals `questions.length`.
   */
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

/** Whether the current question has an answer. */
export function isAnswered(quiz: Quiz): boolean {
  return quiz.answers.length > quiz.position;
}

/** Record the answer that the current question gets now. Its first answer counts. */
export function answerQuestion(
  quiz: Quiz,
  selected: readonly number[],
  now: string,
): Quiz {
  if (isFinished(quiz) || isAnswered(quiz)) {
    return quiz;
  }
  const answers = [...quiz.answers, [...selected]];
  const isLast = answers.length === quiz.questions.length;
  return { ...quiz, answers, ...(isLast && { finishedAt: now }) };
}

/** Move on, but only once the current question is answered. */
export function nextQuestion(quiz: Quiz): Quiz {
  return isAnswered(quiz) ? { ...quiz, position: quiz.position + 1 } : quiz;
}

/** The first question whose answer in `theirs` isn't in `mine`, counted from 0, or -1 if there is none. */
export function firstNewAnswer(theirs: number[][], mine: number[][]): number {
  return theirs.findIndex((selected, i) => selected.join() !== mine[i]?.join());
}

/**
 * Whether the saved quiz has got further than this tab's copy. Then the visitor has gone on with it in another
 * tab, or has started a new one there.
 */
export function isAhead(saved: Quiz, mine: Quiz): boolean {
  return saved.id === mine.id
    ? firstNewAnswer(saved.answers, mine.answers) !== -1 ||
        saved.position > mine.position
    : saved.startedAt > mine.startedAt;
}

/** Tells the visitor what they have already done in another tab, or on another device. */
export interface QuizNotice {
  text: string;
  quizId: string;
  /** The first question that has no answer yet, counted from 0. The notice stays until the visitor leaves it. */
  until: number;
}

/**
 * For a page that goes on with the saved quiz instead of `mine`, because of what happened elsewhere. There is
 * nothing to tell if the visitor only went on to the next question in both places.
 */
export function quizNotice(
  saved: Quiz,
  mine: Quiz,
  where: "in another tab" | "on another device",
): QuizNotice | null {
  const notice = { quizId: saved.id, until: saved.answers.length };
  if (saved.id !== mine.id) {
    const text = `You started this quiz ${where}. It replaced the one that was open here.`;
    return { ...notice, text };
  }
  const answered = firstNewAnswer(saved.answers, mine.answers);
  if (answered === -1) {
    return null;
  }
  const text = `An answer was already submitted for question ${answered + 1} ${where}.`;
  return { ...notice, text };
}

/**
 * Whether the notice is still on the page. Not only for the question that was on screen: an Enter right after the
 * answer would skip it.
 */
export function showsNotice(quiz: Quiz, notice: QuizNotice): boolean {
  return notice.quizId === quiz.id && quiz.position <= notice.until;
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

/** What an attempt has of each question, besides the answer. */
const asked = ({ id, revision_id, choices }: BankQuestion) => ({
  question_id: id,
  revision_id,
  choice_order: choices.map((choice) => choice.id),
});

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
      ...asked(question),
      selected,
      correct: isCorrect(question.choices, selected),
    })),
  };
}

/** The quiz as it is now, finished or not, for the account that it's in. */
export function toAccountQuiz(quiz: Quiz): AccountQuiz {
  const { answers, ...attempt } = toAttempt(quiz, quiz.startedAt);
  const open = quiz.questions
    .slice(quiz.answers.length)
    .map((question) => ({ ...asked(question), selected: null, correct: null }));
  return {
    ...attempt,
    finished_at: quiz.finishedAt ?? null,
    answers: [...answers, ...open],
  };
}

/**
 * The other way round: an unfinished quiz from an account. It goes on at its first question without an answer.
 * `questions` are whole, in quiz order, each with its choices in the order shown.
 */
export function toQuiz(
  attempt: AccountQuiz,
  questions: BankQuestion[],
  topics: string[][],
): Quiz {
  const answers = givenAnswers(attempt);
  return {
    id: attempt.id,
    startedAt: attempt.started_at,
    mode: attempt.mode,
    bankVersion: attempt.bank_version,
    settings: attempt.settings,
    topics,
    questions,
    answers,
    position: answers.length,
  };
}

/** On every span of a quiz. The names are listed in plan/spec/observability.md. */
export function quizAttributes(quiz: Quiz) {
  const { settings } = quiz;
  const limit = settings?.length ?? null;
  return {
    "quiz.id": quiz.id,
    "quiz.mode": quiz.mode,
    // An exam without settings asks everything, section by section (Quiz).
    "quiz.order": settings?.order ?? "by_section",
    "quiz.topics":
      !settings || settings.topics.length === 0
        ? "all"
        : settings.topics.map((path) => path.join(" → ")).join("; "),
    "quiz.tags": settings?.tags?.length ? settings.tags.join("; ") : "all",
    "quiz.only": settings?.only ?? "all",
    // Left out without a limit, because a column in Honeycomb holds one type.
    ...(limit === null ? {} : { "quiz.max_questions": limit }),
    "quiz.question_count": quiz.questions.length,
    "bank.version": quiz.bankVersion,
  };
}
