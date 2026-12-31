import { useState, type ReactNode } from "react";
import { Navigate } from "react-router";
import {
  answeredQuestions,
  answerQuestion,
  isFinished,
  nextQuestion,
  quizAttributes,
  quizNotice,
  showsNotice,
  toAttempt,
  type Quiz,
  type QuizNotice,
} from "@/features/take_quiz/logic";
import { QuestionCard } from "@/features/take_quiz/QuestionCard";
import { QuizArrows } from "@/features/take_quiz/QuizArrows";
import { useQuizPage, useSavedQuiz } from "@/features/take_quiz/useSavedQuiz";
import { AccountContext, useAccount } from "@/shared/account/useAccount";
import { useSaveAttempt } from "@/shared/attempts/useAttempts";
import { isCorrect, percent } from "@/shared/grading";
import type { BankQuestion } from "@/shared/question_bank/bank";
import { withLatestExplanations } from "@/shared/question_bank/explanations";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";
import type { QuizMode } from "@/shared/quiz_settings";
import { recordAction } from "@/shared/telemetry";

interface TakeQuizPageProps {
  mode: QuizMode;
  /** Shown once the quiz is finished. The results are another slice, so the host passes them in. */
  renderResults: (quiz: Quiz) => ReactNode;
}

/**
 * The saved quiz, which "Start quiz" creates. It holds its own questions, so it doesn't change
 * when a newer bank arrives, and it goes on while the API is down. Only the explanations are the bank's
 * latest, once it's there.
 *
 * It stays with the account that the page was opened with, and so do its results. The server may say only
 * later who is signed in, and the quiz must not vanish then.
 */
export function TakeQuizPage(props: TakeQuizPageProps) {
  const account = useAccount();
  const [openedWith] = useState(account);
  return (
    <AccountContext value={openedWith}>
      <SavedQuizPage {...props} />
    </AccountContext>
  );
}

function SavedQuizPage({ mode, renderResults }: TakeQuizPageProps) {
  const { quiz, take } = useSavedQuiz(mode);
  const saveAttempt = useSaveAttempt();
  const state = useQuestionBank();
  const [notice, setNotice] = useState<QuizNotice | null>(null);
  useQuizPage(mode, setNotice);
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

  /** Gives the quiz after the step, or `null` if the step doesn't count. */
  async function go(step: (quiz: Quiz) => Quiz): Promise<Quiz | null> {
    const taken = await take(step);
    if (!taken) {
      return null;
    }
    const { before, after, saved } = taken;
    if (saved !== after) {
      setNotice(quizNotice(saved, before, "in another tab"));
      return null;
    }
    return after;
  }

  // Both record only a step that counts, so no answer is recorded twice, and no quiz is saved twice.

  async function answer(selected: number[]) {
    const now = new Date().toISOString();
    const answered = await go((current) =>
      answerQuestion(current, selected, now),
    );
    if (!answered) {
      return;
    }
    const question = answered.questions[answered.position];
    recordAction("quiz.answer", {
      ...quizAttributes(answered),
      "question.id": question.id,
      "question.revision_id": question.revision_id,
      "question.type": question.type,
      "question.section": question.section,
      "answer.correct": isCorrect(question.choices, selected),
    });
  }

  async function next() {
    const moved = await go(nextQuestion);
    if (!moved || !isFinished(moved)) {
      return;
    }
    // Here, on "See results", and not in an effect, which would run again after a refresh.
    void saveAttempt(
      toAttempt(moved, moved.finishedAt ?? new Date().toISOString()),
      moved.questions,
    );
    const correct = answeredQuestions(moved).filter(({ question, selected }) =>
      isCorrect(question.choices, selected),
    ).length;
    recordAction("quiz.finish", {
      ...quizAttributes(moved),
      "quiz.correct_count": correct,
      "quiz.score_percent": percent({
        correct,
        total: moved.questions.length,
      }),
    });
  }

  // Each question starts afresh, also if the quiz has got there in another tab or on another device.
  const place = `${quiz.id} ${quiz.position}`;
  return (
    <main>
      {notice && showsNotice(quiz, notice) && (
        <p
          key={`notice ${place}`} // Or the next question would leave it above the window.
          ref={scrollIntoView}
          role="alert"
          className="notice quiz-notice"
        >
          {notice.text}
        </p>
      )}
      <QuizInProgress
        key={place}
        quiz={quiz}
        // Only to show. The quiz itself, which is saved, keeps its questions as they are.
        questions={withLatestExplanations(
          quiz.questions,
          state.status === "ready" ? state.bank : null,
        )}
        onAnswer={answer}
        onNext={next}
        renderResults={renderResults}
      />
    </main>
  );
}

function scrollIntoView(element: HTMLElement | null) {
  element?.scrollIntoView({ block: "nearest" });
}

interface QuizInProgressProps extends Pick<TakeQuizPageProps, "renderResults"> {
  quiz: Quiz;
  questions: BankQuestion[];
  onAnswer: (selected: number[]) => void;
  onNext: () => void;
}

/** The current question, or the results. In Practice Mode, the visitor can look back from there. */
function QuizInProgress({
  quiz,
  questions,
  onAnswer,
  onNext,
  renderResults,
}: QuizInProgressProps) {
  // How many questions back the visitor is looking, in Practice Mode. It isn't saved, so a refresh
  // shows the current question again.
  const [stepsBack, setStepsBack] = useState(0);
  // Only for multiple select: the choices ticked so far in the current question. Here and not in its
  // card, so that they're still ticked after a look at an earlier question.
  const [ticked, setTicked] = useState<number[]>([]);
  const shown = quiz.position - stepsBack;

  // From an earlier question, this only leads forward again.
  const goOn = stepsBack > 0 ? () => setStepsBack(stepsBack - 1) : onNext;

  const question = questions.at(shown);
  return (
    <>
      {question ? (
        <QuestionCard
          key={question.id}
          question={question}
          number={shown + 1}
          total={questions.length}
          answer={quiz.answers.at(shown) ?? null}
          ticked={ticked}
          exam={quiz.mode === "exam"}
          onTick={setTicked}
          onAnswer={onAnswer}
          onNext={goOn}
        />
      ) : (
        renderResults({ ...quiz, questions })
      )}
      {quiz.mode === "practice" && (
        <QuizArrows
          quiz={quiz}
          shown={shown}
          onBack={() => setStepsBack(stepsBack + 1)}
          onForward={goOn}
        />
      )}
    </>
  );
}
