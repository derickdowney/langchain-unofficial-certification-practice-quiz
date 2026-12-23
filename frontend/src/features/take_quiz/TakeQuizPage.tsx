import { useState, type ReactNode } from "react";
import { Navigate } from "react-router";
import {
  answeredQuestions,
  answerQuestion,
  isAnswered,
  isFinished,
  nextQuestion,
  quizAttributes,
  toAttempt,
  type Quiz,
} from "@/features/take_quiz/logic";
import { QuestionCard } from "@/features/take_quiz/QuestionCard";
import { QuizArrows } from "@/features/take_quiz/QuizArrows";
import { useSavedQuiz } from "@/features/take_quiz/useSavedQuiz";
import { saveAttempt } from "@/shared/attempts/store";
import { isCorrect } from "@/shared/grading";
import { withLatestExplanations } from "@/shared/question_bank/explanations";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";
import type { QuizMode } from "@/shared/quiz_settings";
import { recordAction } from "@/shared/telemetry";

interface TakeQuizPageProps {
  /** Shown once the quiz is finished. The results are another slice, so the host passes them in. */
  renderResults: (quiz: Quiz) => ReactNode;
}

/**
 * The saved quiz, which "Start quiz" creates. It holds its own questions, so it doesn't change
 * when a newer bank arrives, and it goes on while the API is down. Only the explanations are the bank's
 * latest, once it's there.
 */
export function TakeQuizPage({
  mode,
  renderResults,
}: TakeQuizPageProps & { mode: QuizMode }) {
  const { quiz, save } = useSavedQuiz(mode);
  if (quiz === undefined) {
    return (
      <main>
        <p>Loading your quiz…</p>
      </main>
    );
  }
  if (quiz === null) {
    return <Navigate to="/" replace />;
  }
  return (
    <main>
      <QuizInProgress quiz={quiz} save={save} renderResults={renderResults} />
    </main>
  );
}

function QuizInProgress({
  quiz,
  save,
  renderResults,
}: TakeQuizPageProps & { quiz: Quiz; save: (quiz: Quiz) => void }) {
  // How many questions back the visitor is looking, in Practice Mode. It isn't saved, so a refresh
  // shows the current question again.
  const [stepsBack, setStepsBack] = useState(0);
  // Only for multiple select: the choices ticked so far in the current question. Here and not in its
  // card, so that they're still ticked after a look at an earlier question.
  const [ticked, setTicked] = useState<number[]>([]);
  const shown = quiz.position - stepsBack;
  const state = useQuestionBank();
  // Only to show. The quiz itself, which is saved, keeps its questions as they are.
  const questions = withLatestExplanations(
    quiz.questions,
    state.status === "ready" ? state.bank : null,
  );

  // Recorded here and not in a setState updater, which StrictMode runs twice.
  function answer(selected: number[]) {
    if (isAnswered(quiz)) {
      return;
    }
    save(answerQuestion(quiz, selected));
    const question = quiz.questions[quiz.position];
    recordAction("quiz.answer", {
      ...quizAttributes(quiz),
      "question.id": question.id,
      "question.revision_id": question.revision_id,
      "question.type": question.type,
      "question.section": question.section,
      "answer.correct": isCorrect(question.choices, selected),
    });
  }

  function next() {
    const moved = nextQuestion(quiz);
    if (moved === quiz) {
      return;
    }
    save(moved);
    setTicked([]);
    if (isFinished(moved)) {
      // Here, on "See results", and not in an effect, which would run again after a refresh.
      void saveAttempt(
        toAttempt(moved, new Date().toISOString()),
        moved.questions,
      );
      const correct = answeredQuestions(moved).filter(
        ({ question, selected }) => isCorrect(question.choices, selected),
      ).length;
      recordAction("quiz.finish", {
        ...quizAttributes(moved),
        "quiz.correct_count": correct,
        // Rounded down, as on the results page.
        "quiz.score_percent": Math.floor(
          (100 * correct) / moved.questions.length,
        ),
      });
    }
  }

  function show(position: number) {
    setStepsBack(quiz.position - position);
  }

  const total = questions.length;
  const question = questions.at(shown);
  return (
    <>
      {question ? (
        <QuestionCard
          key={question.id}
          question={question}
          number={shown + 1}
          total={total}
          answer={quiz.answers.at(shown) ?? null}
          ticked={ticked}
          exam={quiz.mode === "exam"}
          onTick={setTicked}
          onAnswer={answer}
          onNext={stepsBack > 0 ? () => show(shown + 1) : next}
        />
      ) : (
        renderResults({ ...quiz, questions })
      )}
      {quiz.mode === "practice" && (
        <QuizArrows
          shown={shown}
          position={quiz.position}
          total={total}
          onMove={show}
        />
      )}
    </>
  );
}
