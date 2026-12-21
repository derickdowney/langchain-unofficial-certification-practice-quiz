import { useNavigate } from "react-router";
import {
  isFinished,
  quizAttributes,
  startQuiz,
  type Quiz,
  type QuizRequest,
} from "@/features/take_quiz/logic";
import { useSavedQuiz } from "@/features/take_quiz/useSavedQuiz";
import { recordAction } from "@/shared/telemetry";

/** Whether starting a new quiz would lose answers. */
function hasUnfinishedAnswers(quiz: Quiz | null | undefined): quiz is Quiz {
  return !!quiz && !isFinished(quiz) && quiz.answers.length > 0;
}

/**
 * Gives a function that starts the requested quiz, saves it and opens it. It replaces the saved
 * quiz, so it asks first if that one is unfinished and has answers.
 */
export function useStartQuiz(): (request: QuizRequest) => void {
  const { quiz: saved, save } = useSavedQuiz();
  const navigate = useNavigate();

  return (request) => {
    if (
      hasUnfinishedAnswers(saved) &&
      !window.confirm(
        `You have an unfinished quiz (question ${saved.position + 1} of ${saved.questions.length}). ` +
          "Start a new one and lose those answers?",
      )
    ) {
      return;
    }
    const quiz = startQuiz(crypto.randomUUID(), request);
    save(quiz);
    recordAction("quiz.start", quizAttributes(quiz));
    void navigate("/quiz");
  };
}
