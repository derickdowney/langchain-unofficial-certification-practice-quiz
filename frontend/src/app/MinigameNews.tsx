import { toAttempt, type Quiz } from "@/features/take_quiz/logic";
import type { Attempt } from "@/shared/attempts/attempt";
import { useAttempts } from "@/shared/attempts/useAttempts";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";
import { bestExams, hasEveryStar } from "@/shared/ranks";

/**
 * Says where the minigame is, below the scores of the exam that won the last gold star. Its row on the start
 * page is out of sight until the visitor opens the topics, so nobody would find it otherwise.
 */
export function MinigameNews({ quiz }: { quiz: Quiz }) {
  const history = useAttempts();
  const state = useQuestionBank();
  if (history?.status !== "ready" || state.status !== "ready") {
    return null;
  }
  // The browser may still be saving this quiz. After a refresh, it's among the others.
  const others = history.data.filter(({ id }) => id !== quiz.id);
  const all = [...others, toAttempt(quiz, quiz.startedAt)]; // No matter when it ended.
  const isComplete = (exams: readonly Attempt[]) =>
    hasEveryStar(bestExams(state.bank, exams));
  if (isComplete(others) || !isComplete(all)) {
    return null;
  }
  return (
    <p className="minigame-news">
      <strong>Every topic has a gold star.</strong> There's now a minigame in
      Exam Mode, below the topics.
    </p>
  );
}
