import { useNavigate } from "react-router";
import {
  isFinished,
  QUIZ_NAMES,
  QUIZ_PATHS,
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
 * quiz of the same mode, so it asks first if that one is unfinished and has answers. The other
 * mode's quiz stays.
 */
export function useStartQuiz(): (request: QuizRequest) => void {
  const saved = {
    practice: useSavedQuiz("practice"),
    exam: useSavedQuiz("exam"),
  };
  const navigate = useNavigate();

  return async (request) => {
    const { reread, start } = saved[request.mode];
    const name = QUIZ_NAMES[request.mode];
    const earlier = await reread(); // The visitor may have gone on with it in another tab.
    if (
      hasUnfinishedAnswers(earlier) &&
      !window.confirm(
        `You have an unfinished ${name} (question ${earlier.position + 1} of ${earlier.questions.length}). ` +
          `Start a new one and lose those answers?`,
      )
    ) {
      return;
    }
    const quiz = startQuiz(
      crypto.randomUUID(),
      new Date().toISOString(),
      request,
    );
    start(quiz, earlier ?? null);
    recordAction("quiz.start", quizAttributes(quiz));
    void navigate(QUIZ_PATHS[quiz.mode]);
  };
}
