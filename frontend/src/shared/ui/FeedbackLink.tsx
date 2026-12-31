import { feedbackUrl } from "@/shared/feedback";
import type { BankQuestion } from "@/shared/question_bank/bank";
import { recordAction } from "@/shared/telemetry";

/**
 * The last line of a question, before its answer too. It leads to a form on GitHub, in a new tab, so that a
 * quiz stays where it is.
 */
export function FeedbackLink({ question }: { question: BankQuestion }) {
  return (
    <a
      className="feedback-link"
      href={feedbackUrl(question)}
      target="_blank"
      onClick={() =>
        recordAction("question.feedback", {
          "question.id": question.id,
          "question.revision_id": question.revision_id,
        })
      }
    >
      Suggest a change to this question
    </a>
  );
}
