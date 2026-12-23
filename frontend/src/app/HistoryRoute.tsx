import { useDeleteFinishedQuizzes } from "@/features/take_quiz/useSavedQuiz";
import { HistoryPage } from "@/features/view_history/HistoryPage";

/** Joins the history to the last quiz of each mode, which is another slice. */
export function HistoryRoute() {
  return <HistoryPage onClear={useDeleteFinishedQuizzes()} />;
}
