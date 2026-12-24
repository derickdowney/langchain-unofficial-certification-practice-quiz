import { useLocation } from "react-router";
import { ConfigureQuizPage } from "@/features/configure_quiz/ConfigureQuizPage";
import { ContinueQuiz } from "@/features/take_quiz/ContinueQuiz";
import { useUnfinishedQuizzes } from "@/features/take_quiz/useSavedQuiz";
import { useStartQuiz } from "@/features/take_quiz/useStartQuiz";

/** Joins the setup screen to the quiz, which is another slice. */
export function SetupRoute() {
  const startQuiz = useStartQuiz();
  const unfinished = useUnfinishedQuizzes();
  const { state } = useLocation();
  return (
    <ConfigureQuizPage
      onStart={startQuiz}
      // From the results of a quiz, the link here brings its mode (routes.tsx).
      firstMode={state?.mode}
      // The number keys go from the top of the page to the bottom. Each unfinished quiz has two.
      continueQuiz={unfinished?.map((quiz, index) => (
        <ContinueQuiz key={quiz.mode} quiz={quiz} firstKey={2 * index + 1} />
      ))}
      firstKey={unfinished && 2 * unfinished.length + 1}
    />
  );
}
