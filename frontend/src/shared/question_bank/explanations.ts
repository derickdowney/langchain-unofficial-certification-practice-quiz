import type { BankQuestion, QuestionBank } from "@/shared/question_bank/bank";

/**
 * The questions of a saved quiz, with the explanations and sources that the bank has for them now. A quiz
 * keeps its questions as they were when it started, and an explanation may be newer than that. A question
 * that has changed since keeps what it had, because the new explanation may not fit it.
 */
export function withLatestExplanations(
  questions: readonly BankQuestion[],
  bank: QuestionBank | null,
): BankQuestion[] {
  const latest = new Map(
    bank?.questions.map((question) => [question.id, question]),
  );
  return questions.map((question) => {
    const now = latest.get(question.id);
    return now && asksTheSame(now, question)
      ? { ...question, explanation: now.explanation, sources: now.sources }
      : question;
  });
}

/** The order of the choices doesn't matter, because every quiz shuffles them. */
function asksTheSame(a: BankQuestion, b: BankQuestion): boolean {
  return (
    a.prompt === b.prompt &&
    a.choices.length === b.choices.length &&
    a.choices.every(({ id, text, correct }) => {
      const other = b.choices.find((choice) => choice.id === id);
      return other?.text === text && other.correct === correct;
    })
  );
}
