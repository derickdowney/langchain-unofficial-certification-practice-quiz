import { Link } from "react-router";
import { QUIZ_NAMES, QUIZ_PATHS, type Quiz } from "@/features/take_quiz/logic";
import { KeyCap } from "@/shared/ui/KeyCap";

interface ContinueQuizProps {
  /** An unfinished quiz. */
  quiz: Quiz;
  /** The number key that opens it. */
  shortcut: number;
}

/** For the start page: a link back to an unfinished quiz. */
export function ContinueQuiz({ quiz, shortcut }: ContinueQuizProps) {
  const key = String(shortcut);
  return (
    <p className="continue-quiz">
      <Link to={QUIZ_PATHS[quiz.mode]} aria-keyshortcuts={key}>
        <KeyCap name={key} />
        Continue the {QUIZ_NAMES[quiz.mode]} at question {quiz.position + 1} of{" "}
        {quiz.questions.length}
      </Link>
    </p>
  );
}
