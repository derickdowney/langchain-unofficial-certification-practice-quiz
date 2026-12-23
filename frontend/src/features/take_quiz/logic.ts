import type { Attempt } from "@/shared/attempts/attempt";
import { isCorrect } from "@/shared/grading";
import type { BankQuestion, QuestionBank } from "@/shared/question_bank/bank";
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

/** Record the answer to the current question. Its first answer counts. */
export function answerQuestion(quiz: Quiz, selected: readonly number[]): Quiz {
  if (isFinished(quiz) || isAnswered(quiz)) {
    return quiz;
  }
  return { ...quiz, answers: [...quiz.answers, [...selected]] };
}

/** Move on, but only once the current question is answered. */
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
      choice_order: question.choices.map(({ id }) => id),
      selected,
      correct: isCorrect(question.choices, selected),
    })),
  };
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
    "quiz.tags": settings?.tags?.length ? settings.tags.join("; ") : "all",
    "quiz.only": settings?.only ?? "all",
    // Left out without a limit, because a column in Honeycomb holds one type.
    ...(limit === null ? {} : { "quiz.max_questions": limit }),
    "quiz.question_count": quiz.questions.length,
    "bank.version": quiz.bankVersion,
  };
}
