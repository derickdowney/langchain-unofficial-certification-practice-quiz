import { expect, test } from "vitest";
import { knownOverTime } from "@/features/view_progress/logic";
import type { Attempt } from "@/shared/attempts/attempt";
import type { BankQuestion } from "@/shared/question_bank/bank";

/** A quiz that asked these questions, and whether each answer was right. */
function quiz(answers: Record<string, boolean>): Attempt {
  return {
    answers: Object.entries(answers).map(([question_id, correct]) => ({
      question_id,
      correct,
    })),
  } as Attempt;
}

/** `ids` are the questions of the bank, and the first of the quizzes is the oldest. */
function stepsAfter(ids: string[], ...quizzes: Attempt[]) {
  const questions = ids.map((id) => ({ id })) as BankQuestion[];
  return knownOverTime(questions, quizzes.toReversed());
}

/** How many questions of each step are known, missed and not asked yet, e.g. "2 + 1 + 0". */
const numbers = (...args: Parameters<typeof stepsAfter>) =>
  stepsAfter(...args).map(
    ({ known, missed, unasked }) => `${known} + ${missed} + ${unasked}`,
  );

test("only the latest answer to a question counts, whether it got better or worse", () => {
  const quizzes = [
    quiz({ a: false, b: true }),
    quiz({ a: true }),
    quiz({ b: false }),
    quiz({ b: false, c: true }),
  ];
  expect(numbers(["a", "b", "c"], ...quizzes)).toEqual([
    "0 + 0 + 3",
    "1 + 1 + 1",
    "2 + 0 + 1",
    "1 + 1 + 1",
    "2 + 1 + 0",
  ]);
});

test("each step has its quiz, from before the first one to the latest", () => {
  const [first, second] = [quiz({ a: true }), quiz({ a: false })];

  const steps = stepsAfter(["a"], first, second);

  expect(steps.map(({ attempt }) => attempt)).toEqual([null, first, second]);
  expect(steps[1].attempt).toBe(first);
  expect(numbers(["a"], first)).toEqual(["0 + 0 + 1", "1 + 0 + 0"]);
  expect(numbers(["a"])).toEqual(["0 + 0 + 1"]);
});

test("a question that the bank no longer has never counts, and a new one only once it's asked", () => {
  const quizzes = [
    quiz({ a: true, retired: true }),
    quiz({ retired: false }),
    quiz({ new: true }),
  ];
  expect(numbers(["a", "new"], ...quizzes)).toEqual([
    "0 + 0 + 2",
    "1 + 0 + 1",
    "1 + 0 + 1",
    "2 + 0 + 0",
  ]);
});
