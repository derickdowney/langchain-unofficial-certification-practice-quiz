import type { RouteObject } from "react-router";
import { HomeRoute } from "@/app/HomeRoute";
import { ResultsSummary } from "@/features/review_results/ResultsSummary";
import { answeredQuestions } from "@/features/take_quiz/logic";
import { TakeQuizPage } from "@/features/take_quiz/TakeQuizPage";

// One line per feature page.
export const routes: RouteObject[] = [
  { path: "/", element: <HomeRoute /> },
  {
    path: "/quiz",
    element: (
      <TakeQuizPage
        renderResults={(quiz) => (
          <ResultsSummary
            answered={answeredQuestions(quiz)}
            topics={quiz.topics}
          />
        )}
      />
    ),
  },
];
