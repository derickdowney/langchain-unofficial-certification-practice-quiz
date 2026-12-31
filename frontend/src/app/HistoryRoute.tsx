import { ImportLine } from "@/features/import_local_history/ImportLine";
import { useLocalQuizzes } from "@/features/import_local_history/useLocalQuizzes";
import { SignInLink } from "@/features/sign_in/SignInLink";
import { localQuizzes } from "@/features/take_quiz/store";
import { useDeleteFinishedQuizzes } from "@/features/take_quiz/useSavedQuiz";
import { HistoryPage } from "@/features/view_history/HistoryPage";

/** Joins the history to the last quiz of each mode, and to all that is about an account, which are other slices. */
export function HistoryRoute() {
  const deleteFinishedQuizzes = useDeleteFinishedQuizzes();
  const local = useLocalQuizzes(localQuizzes);
  return (
    <HistoryPage
      onClear={deleteFinishedQuizzes}
      onlyHere={local.quizzes.length > 0 && <ImportLine local={local} />}
      signInLink={<SignInLink />}
    />
  );
}
