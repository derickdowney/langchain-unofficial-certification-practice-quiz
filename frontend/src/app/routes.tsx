import type { RouteObject } from "react-router";
import { AttemptRoute } from "@/app/AttemptRoute";
import { HistoryRoute } from "@/app/HistoryRoute";
import { SetupRoute } from "@/app/SetupRoute";
import { ResultsSummary } from "@/features/review_results/ResultsSummary";
import { ReviewResults } from "@/features/review_results/ReviewResults";
import {
  answeredQuestions,
  QUIZ_PATHS,
  type Quiz,
} from "@/features/take_quiz/logic";
import { TakeQuizPage } from "@/features/take_quiz/TakeQuizPage";
import { ProgressPage } from "@/features/view_progress/ProgressPage";

// The score, and a closed panel with the results of each topic and each question.
export const results = (quiz: Quiz) => {
  const answered = answeredQuestions(quiz);
  return (
    <>
      <ResultsSummary
        answered={answered}
        exam={quiz.mode === "exam"}
        back={{ to: "/", text: "Back to the start" }}
      />
      <ReviewResults answered={answered} topics={quiz.topics} />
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
  { path: "/history", element: <HistoryRoute /> },
  { path: "/history/:id", element: <AttemptRoute /> },
  { path: "/progress", element: <ProgressPage /> },
];
