import { Link } from "react-router";
import { isFinished } from "@/features/take_quiz/logic";
import { useSavedQuiz } from "@/features/take_quiz/useSavedQuiz";

/** For the start page: a link back to the unfinished quiz, or nothing. */
export function ContinueQuiz() {
  const { quiz } = useSavedQuiz();
  if (!quiz || isFinished(quiz)) {
    return null;
  }
  return (
    <p>
      You have an unfinished quiz.{" "}
      <Link to="/quiz">
        Continue at question {quiz.position + 1} of {quiz.questions.length}
      </Link>
    </p>
  );
}
