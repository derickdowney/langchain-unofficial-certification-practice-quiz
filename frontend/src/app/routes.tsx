import type { RouteObject } from "react-router";
import { SetupRoute } from "@/app/SetupRoute";
import { QuestionList } from "@/features/review_results/QuestionList";
import { ResultsSummary } from "@/features/review_results/ResultsSummary";
import {
  answeredQuestions,
  QUIZ_PATHS,
  type Quiz,
} from "@/features/take_quiz/logic";
import { TakeQuizPage } from "@/features/take_quiz/TakeQuizPage";

// The scores, and then every question with its correct answer.
export const results = (quiz: Quiz) => {
  const exam = quiz.mode === "exam";
  const answered = answeredQuestions(quiz);
  return (
    <>
      <ResultsSummary answered={answered} topics={quiz.topics} exam={exam} />
      <QuestionList answered={answered} />
    </>
  );
};

// One line per feature page.
export const routes: RouteObject[] = [
  { path: "/", element: <SetupRoute /> },
  {
    path: QUIZ_PATHS.practice,
    element: <TakeQuizPage mode="practice" renderResults={results} />,
  },
  {
    path: QUIZ_PATHS.exam,
    element: <TakeQuizPage mode="exam" renderResults={results} />,
  },
];
