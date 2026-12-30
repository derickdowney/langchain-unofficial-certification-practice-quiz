import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { ConfigureQuizPage } from "@/features/configure_quiz/ConfigureQuizPage";
import { readBestScore } from "@/features/play_minigame/store";
import { SignInNotice } from "@/features/sign_in/SignInNotice";
import { SignOut } from "@/features/sign_out/SignOut";
import { ContinueQuiz } from "@/features/take_quiz/ContinueQuiz";
import { useUnfinishedQuizzes } from "@/features/take_quiz/useSavedQuiz";
import { useStartQuiz } from "@/features/take_quiz/useStartQuiz";
import { useAccount } from "@/shared/account/useAccount";

/** Joins the setup screen to the quiz, the minigame, and signing in and out, which are other slices. */
export function SetupRoute() {
  const startQuiz = useStartQuiz();
  const unfinished = useUnfinishedQuizzes();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [bestScore] = useState(readBestScore);
  const account = useAccount();
  return (
    <ConfigureQuizPage
      onStart={startQuiz}
      minigame={{ bestScore, onStart: () => void navigate("/game") }}
      // From the results of a quiz, the link here brings its mode (routes.tsx).
      firstMode={state?.mode}
      signInNotice={<SignInNotice />}
      accountControl={account && <SignOut account={account} />}
      // By its ID, so that the question whether to delete it closes if another quiz takes its place.
      continueQuiz={unfinished?.map((quiz) => (
        <ContinueQuiz key={quiz.id} quiz={quiz} />
      ))}
    />
  );
}
