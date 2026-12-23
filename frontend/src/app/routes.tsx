import type { RouteObject } from "react-router";
import { AttemptRoute } from "@/app/AttemptRoute";
import { SetupRoute } from "@/app/SetupRoute";
import { QuestionList } from "@/features/review_results/QuestionList";
import { ResultsSummary } from "@/features/review_results/ResultsSummary";
import { TopicScores } from "@/features/review_results/TopicScores";
import {
  answeredQuestions,
  QUIZ_PATHS,
  type Quiz,
} from "@/features/take_quiz/logic";
import { TakeQuizPage } from "@/features/take_quiz/TakeQuizPage";
import { HistoryPage } from "@/features/view_history/HistoryPage";

// The score, and two closed panels: the scores of the topics, and every question with its correct answer.
export const results = (quiz: Quiz) => {
  const answered = answeredQuestions(quiz);
  return (
    <>
      <ResultsSummary
        answered={answered}
        exam={quiz.mode === "exam"}
        back={{ to: "/", text: "Back to the start" }}
      />
      <TopicScores answered={answered} topics={quiz.topics} />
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
  { path: "/history", element: <HistoryPage /> },
  { path: "/history/:id", element: <AttemptRoute /> },
];
