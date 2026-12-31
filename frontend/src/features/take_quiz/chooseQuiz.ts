/** The rules for going on with a quiz from another device. */
import {
  firstNewAnswer,
  isFinished,
  type Quiz,
} from "@/features/take_quiz/logic";
import { givenAnswers, type AccountQuiz } from "@/shared/attempts/attempt";

/** What this browser had of an account, right before it asked for the account's quizzes. */
export interface BeforeLoad {
  /** The saved quizzes that had nothing left to send. */
  settled: Quiz[];
  /** The IDs of all saved quizzes, and of those with something left to send, such as a deletion. */
  known: string[];
}

/** What the account has. */
export interface AccountQuizzes {
  /** Every quiz, finished or not, in both modes. */
  quizzes: readonly AccountQuiz[];
  /** The unfinished ones in one mode. The one that was started last comes first. */
  unfinished: readonly Quiz[];
}

/**
 * Which quiz a mode goes on with, once the account's quizzes are here. `mine` is what this browser has by then.
 * On the page of the quiz, the results stay, and only a quiz that was started later can take its place.
 */
export function chooseQuiz(
  mine: Quiz | null,
  { quizzes, unfinished }: AccountQuizzes,
  before: BeforeLoad,
  isOnScreen: boolean,
): Quiz | null {
  // One that is known, but isn't here any more, was replaced, finished or deleted here in the meantime.
  const newest = unfinished.find(
    ({ id }) => id !== mine?.id && !before.known.includes(id),
  );
  if (!mine) {
    return newest ?? null;
  }
  const inAccount = quizzes.find(({ id }) => id === mine.id);
  const quiz = inAccount ? withAnswersOf(inAccount, mine) : mine;
  if (isOnScreen && isFinished(mine)) {
    return quiz;
  }
  const isLater = !!newest && newest.startedAt > mine.startedAt;
  const next = isOnScreen && !isLater ? undefined : newest;

  if (quiz.answers.length === quiz.questions.length) {
    // The account counts it as finished since its last answer. But here, "See results" can still be left.
    return isFinished(quiz) ? (next ?? quiz) : quiz;
  }
  const isUnchanged = before.settled.some(
    ({ id, answers }) =>
      id === mine.id && answers.length === mine.answers.length,
  );
  if (!isUnchanged) {
    return quiz; // The visitor has started it, or given an answer, while the account was asked.
  }
  if (!inAccount) {
    return next ?? null; // It was deleted on another device.
  }
  return isLater ? newest : quiz;
}

/**
 * This browser's copy of a quiz with the account's answers, because those were first. What comes after them is
 * still on its way there, and stays. If the account has more answers, the quiz goes on behind them.
 */
export function withAnswersOf(account: AccountQuiz, mine: Quiz): Quiz {
  const theirs = givenAnswers(account);
  if (firstNewAnswer(theirs, mine.answers) === -1) {
    return mine;
  }
  return {
    ...mine,
    answers: [...theirs, ...mine.answers.slice(theirs.length)],
    position:
      theirs.length > mine.answers.length ? theirs.length : mine.position,
    ...(account.finished_at !== null && { finishedAt: account.finished_at }),
  };
}
