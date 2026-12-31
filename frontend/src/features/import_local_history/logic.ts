/** What the pages say about the quizzes that are only in this browser. */
import { isAttempt, type AccountQuiz } from "@/shared/attempts/attempt";
import type { QuestionBank } from "@/shared/question_bank/bank";
import { bestExams } from "@/shared/ranks";

/** E.g. "a gold star", or "3 gold stars". */
const some = (count: number, one: string, several: string) =>
  count === 1 ? `a ${one}` : `${count} ${several}`;

/** E.g. "There are 12 finished quizzes with 3 gold stars, and an unfinished exam." */
export function inWords(
  quizzes: readonly AccountQuiz[],
  bank: QuestionBank,
): string {
  const finished = quizzes.filter(isAttempt);
  const { stars } = bestExams(bank, finished);
  const withStars =
    stars > 0 && ` with ${some(stars, "gold star", "gold stars")}`;
  const parts = [
    finished.length > 0 &&
      some(finished.length, "finished quiz", "finished quizzes") +
        (withStars || ""),
    ...quizzes
      .filter((quiz) => !isAttempt(quiz))
      .map(({ mode }) =>
        mode === "exam" ? "an unfinished exam" : "an unfinished practice quiz",
      ),
  ].filter((part) => part !== false);
  const verb = finished.length > 1 ? "are" : "is";
  const last = parts.pop();
  return `There ${verb} ${[parts.join(", "), last].filter(Boolean).join(", and ")}.`;
}

/** For one quiz, or for several. */
export const itOrThem = (count: number) => (count === 1 ? "it" : "them");

/** On the button while `count` quizzes move, e.g. "Moving them… 9 left". */
export const movingText = (count: number, left: number) =>
  `Moving ${itOrThem(count)}…${count > 1 && left > 0 ? ` ${left} left` : ""}`;
