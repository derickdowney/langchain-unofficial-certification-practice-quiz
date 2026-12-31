import type { BankQuestion } from "@/shared/question_bank/bank";

/**
 * The address of the form for feedback on a question, with its first fields filled in. The form is
 * `.github/ISSUE_TEMPLATE/question.yml`.
 *
 * The id is what finds the question again. Some ids give the answer away, also during an exam, but the owner
 * doesn't mind: the quiz is only for practice.
 */
export function feedbackUrl({ id, prompt }: BankQuestion): string {
  const fields = new URLSearchParams({
    template: "question.yml",
    title: prompt.split("\n")[0].slice(0, 256), // As long as GitHub allows.
    question_id: id,
  });
  return `https://github.com/derickdowney/langchain-unofficial-certification-practice-quiz/issues/new?${fields}`;
}
