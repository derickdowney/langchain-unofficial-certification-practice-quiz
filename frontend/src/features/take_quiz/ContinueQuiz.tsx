import { Link } from "react-router";
import { isFinished, QUIZ_NAMES, QUIZ_PATHS } from "@/features/take_quiz/logic";
import { useSavedQuiz } from "@/features/take_quiz/useSavedQuiz";
import type { QuizMode } from "@/shared/quiz_settings";

/** For the start page: a link back to the mode's unfinished quiz, or nothing. */
export function ContinueQuiz({ mode }: { mode: QuizMode }) {
  const { quiz } = useSavedQuiz(mode);
  if (!quiz || isFinished(quiz)) {
    return null;
  }
  const name = QUIZ_NAMES[mode];
  return (
    <p>
      You have an unfinished {name}.{" "}
      <Link to={QUIZ_PATHS[mode]}>
        Continue the {name} at question {quiz.position + 1} of{" "}
        {quiz.questions.length}
      </Link>
    </p>
  );
}
