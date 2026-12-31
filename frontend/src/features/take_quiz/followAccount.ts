import type { QueryClient } from "@tanstack/react-query";
import { chooseQuiz } from "@/features/take_quiz/chooseQuiz";
import { quizNotice, toQuiz, type Quiz } from "@/features/take_quiz/logic";
import { readBeforeLoad, takeFromAccount } from "@/features/take_quiz/store";
import { pageOf, quizKey } from "@/features/take_quiz/useSavedQuiz";
import type { LoadedQuizzes } from "@/shared/attempts/accountHistory";
import { readStoredBank } from "@/shared/question_bank/store";
import type { QuizMode } from "@/shared/quiz_settings";

const MODES: QuizMode[] = ["exam", "practice"];

/**
 * For each load of an account's quizzes (`LoadHistory`). It's called right before the account is asked, and looks
 * at what is here. Once the quizzes have arrived, the function that it gives back lets each mode go on with the
 * one that `chooseQuiz` picks. So a visitor can start a quiz on one device, and go on with it on another.
 */
export async function followAccount(client: QueryClient, account: string) {
  const before = await readBeforeLoad(account);

  return async ({ quizzes, questions }: LoadedQuizzes) => {
    const stored = await readStoredBank();
    const topics = stored?.bank.topics ?? [];
    // The server gives the newest first.
    const unfinished = quizzes.flatMap((quiz) => {
      const asked = questions.get(quiz.id);
      return asked ? [toQuiz(quiz, asked, topics)] : [];
    });

    async function follow(mode: QuizMode) {
      const theirs = {
        quizzes,
        unfinished: unfinished.filter((quiz) => quiz.mode === mode),
      };
      // First in memory. The visitor's next step then starts from there, and is saved after this.
      const queryKey = quizKey(account, mode);
      const mine = client.getQueryData<Quiz | null>(queryKey);
      if (mine !== undefined) {
        const page = pageOf(account, mode);
        const now = chooseQuiz(mine, theirs, before, page !== null);
        client.setQueryData(queryKey, now);
        const notice =
          mine && now && quizNotice(now, mine, "on another device");
        if (notice) page?.tell(notice);
      }
      await takeFromAccount(account, mode, (saved) =>
        chooseQuiz(saved, theirs, before, false),
      );
    }
    await Promise.all(MODES.map(follow));
  };
}
