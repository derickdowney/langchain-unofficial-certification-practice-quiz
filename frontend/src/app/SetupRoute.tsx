import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { ConfigureQuizPage } from "@/features/configure_quiz/ConfigureQuizPage";
import { ImportDialog } from "@/features/import_local_history/ImportDialog";
import { useLocalQuizzes } from "@/features/import_local_history/useLocalQuizzes";
import { readBestScore } from "@/features/play_minigame/store";
import { SignInNotice } from "@/features/sign_in/SignInNotice";
import { SignOut } from "@/features/sign_out/SignOut";
import { ContinueQuizzes } from "@/features/take_quiz/ContinueQuiz";
import { localQuizzes } from "@/features/take_quiz/store";
import { useUnfinishedQuizzes } from "@/features/take_quiz/useSavedQuiz";
import { useStartQuiz } from "@/features/take_quiz/useStartQuiz";
import { useAccount } from "@/shared/account/useAccount";

/** Joins the setup screen to the quiz, the minigame, signing in and out, and moving quizzes, which are other slices. */
export function SetupRoute() {
  const startQuiz = useStartQuiz();
  const unfinished = useUnfinishedQuizzes();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [bestScore] = useState(readBestScore);
  const account = useAccount();
  const local = useLocalQuizzes(localQuizzes);
  return (
    <>
      <ConfigureQuizPage
        onStart={startQuiz}
        minigame={{ bestScore, onStart: () => void navigate("/game") }}
        // From the results of a quiz, the link here brings its mode (routes.tsx).
        firstMode={state?.mode}
        signInNotice={<SignInNotice />}
        accountControl={account && <SignOut account={account} />}
        continueQuiz={unfinished && <ContinueQuizzes quizzes={unfinished} />}
        hasQuizzesToMove={local.quizzes.length > 0}
      />
      {account && (
        <ImportDialog key={account.id} account={account.id} local={local} />
      )}
    </>
  );
}
