import type { RouteObject } from "react-router";
import { SetupRoute } from "@/app/SetupRoute";
import { ResultsSummary } from "@/features/review_results/ResultsSummary";
import {
  answeredQuestions,
  QUIZ_PATHS,
  type Quiz,
} from "@/features/take_quiz/logic";
import { TakeQuizPage } from "@/features/take_quiz/TakeQuizPage";

// Until 5E, an exam ends with the same results as a practice quiz.
const results = (quiz: Quiz) => (
  <ResultsSummary answered={answeredQuestions(quiz)} topics={quiz.topics} />
);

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
