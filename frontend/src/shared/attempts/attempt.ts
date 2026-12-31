/**
 * A finished quiz, as the browser keeps it, and as an account's go to the server and back. The names are in
 * snake_case because this is that JSON. Only the visitor ever deletes attempts: add only optional
 * fields, and if an old field must change, convert the stored attempts in `upgrade` in `database.ts`.
 */
import type { QuizSettings, QuizMode } from "@/shared/quiz_settings";

export interface Attempt {
  /** The quiz's random ID. Saving the same attempt twice changes nothing. */
  id: string;
  mode: QuizMode;
  /** `null` in an exam from before visitors could choose its topics. It asked every question. */
  settings: QuizSettings | null;
  bank_version: string;
  /** Both in UTC, e.g. `2026-12-16T21:43:42.000Z`. */
  started_at: string;
  finished_at: string;
  /** One for each question, in the order they were asked. */
  answers: AttemptAnswer[];
}

export interface AttemptAnswer {
  question_id: string;
  /** The exact version of the question that the visitor saw. */
  revision_id: number;
  /**
   * The ids of all the choices, in the order the quiz showed them. Attempts from before there was a
   * history page don't have it.
   */
  choice_order?: number[];
  /** The ids of the chosen choices. */
  selected: number[];
  /** The browser's own grading. The server grades again and ignores this. */
  correct: boolean;
}

/** A quiz on its way to an account, or back. It can be unfinished: the open questions come last. */
export interface AccountQuiz extends Omit<Attempt, "finished_at" | "answers"> {
  finished_at: string | null;
  answers: (AttemptAnswer | OpenQuestion)[];
}

type OpenQuestion = Omit<AttemptAnswer, "selected" | "correct"> & {
  selected: null;
  correct: null;
};

export function isAttempt(quiz: AccountQuiz): quiz is Attempt {
  return quiz.finished_at !== null;
}

/** The ids of the chosen choices, for each question that has an answer. */
export function givenAnswers({ answers }: AccountQuiz): number[][] {
  return answers
    .map(({ selected }) => selected)
    .filter((selected) => selected !== null);
}
