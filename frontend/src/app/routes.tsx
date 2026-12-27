import type { RouteObject } from "react-router";
import { AttemptRoute } from "@/app/AttemptRoute";
import { HistoryRoute } from "@/app/HistoryRoute";
import { MinigameNews } from "@/app/MinigameNews";
import { SetupRoute } from "@/app/SetupRoute";
import { MinigamePage } from "@/features/play_minigame/MinigamePage";
import { AboutPage } from "@/features/read_about/AboutPage";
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
  const quizResults = {
    answered: answeredQuestions(quiz),
    topics: quiz.topics,
    exam: quiz.mode === "exam",
  };
  // The start page then has the same mode chosen (SetupRoute). After an exam, it shows what that has won.
  const state = { mode: quiz.mode };
  return (
    <>
      <ResultsSummary
        {...quizResults}
        news={quizResults.exam && <MinigameNews quiz={quiz} />}
        back={{ to: "/", text: "Back to the start", state }}
      />
      <ReviewResults {...quizResults} />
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
  { path: "/game", element: <MinigamePage /> },
  { path: "/about", element: <AboutPage /> },
];
