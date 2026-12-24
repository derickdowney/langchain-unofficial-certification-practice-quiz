import type { Attempt } from "@/shared/attempts/attempt";
import type { BankQuestion } from "@/shared/question_bank/bank";

/** What the visitor knew right after a quiz, or before the first one. */
export interface Step {
  /** The quiz, or `null` before the first one. */
  attempt: Attempt | null;
  /** How many questions were right the last time they were asked, in either mode. */
  known: number;
  /** How many were wrong the last time. */
  missed: number;
  /** How many had never been asked. */
  unasked: number;
}

/**
 * The step before the first quiz, and then one for each quiz up to the latest. Only `questions` count,
 * also in the past. `attempts` has the newest first, as `useAttempts` gives them.
 */
export function knownOverTime(
  questions: readonly BankQuestion[],
  attempts: readonly Attempt[],
): Step[] {
  const ids = new Set(questions.map(({ id }) => id));
  // Whether the latest answer to each question was right.
  const latest = new Map<string, boolean>();
  const steps: Step[] = [
    { attempt: null, known: 0, missed: 0, unasked: ids.size },
  ];
  for (const attempt of attempts.toReversed()) {
    for (const { question_id, correct } of attempt.answers) {
      if (ids.has(question_id)) latest.set(question_id, correct);
    }
    const known = [...latest.values()].filter(Boolean).length;
    steps.push({
      attempt,
      known,
      missed: latest.size - known,
      unasked: ids.size - latest.size,
    });
  }
  return steps;
}
