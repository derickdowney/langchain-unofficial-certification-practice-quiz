import { HomePage } from "@/features/home/HomePage";
import { ContinueQuiz } from "@/features/take_quiz/ContinueQuiz";
import { useStartQuiz } from "@/features/take_quiz/useStartQuiz";

/** Joins the start page to the quiz, which is another slice. */
export function HomeRoute() {
  const startQuiz = useStartQuiz();
  return <HomePage onStart={startQuiz} continueQuiz={<ContinueQuiz />} />;
}
