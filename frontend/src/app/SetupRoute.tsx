import { ConfigureQuizPage } from "@/features/configure_quiz/ConfigureQuizPage";
import { ContinueQuiz } from "@/features/take_quiz/ContinueQuiz";
import { useStartQuiz } from "@/features/take_quiz/useStartQuiz";

/** Joins the setup screen to the quiz, which is another slice. */
export function SetupRoute() {
  const startQuiz = useStartQuiz();
  return (
    <ConfigureQuizPage
      onStart={startQuiz}
      continueQuiz={
        <>
          <ContinueQuiz mode="exam" />
          <ContinueQuiz mode="practice" />
        </>
      }
    />
  );
}
