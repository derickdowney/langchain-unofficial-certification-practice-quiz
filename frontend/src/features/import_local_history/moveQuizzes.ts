import { hasDeclinedMove } from "@/shared/account/declinedMove";
import { inTurn, isRefused } from "@/shared/account/send";
import { apiSend } from "@/shared/api";
import type { AccountQuiz } from "@/shared/attempts/attempt";
import {
  deleteAttempt,
  readAttempt,
  saveAttempt,
} from "@/shared/attempts/store";
import { recordAction } from "@/shared/telemetry";

interface MoveOptions {
  /** Deletes it from the browser's own quizzes in progress, which are another slice. */
  remove: (quiz: AccountQuiz) => Promise<void>;
  /** Called for each quiz that has moved. */
  onMoved: (quiz: AccountQuiz) => void;
}

/**
 * Moves quizzes from this browser into an account, one after the other. Each leaves the browser as soon as the
 * account has it, so nothing gets lost if this ends early. Then the rest is still here.
 *
 * What the server refuses stays here. If it doesn't answer, this throws. If the visitor says "No" in the meantime,
 * it ends.
 */
export async function moveQuizzes(
  account: string,
  quizzes: readonly AccountQuiz[],
  { remove, onMoved }: MoveOptions,
): Promise<void> {
  for (const quiz of quizzes) {
    if (hasDeclinedMove(account)) {
      return;
    }
    try {
      await inTurn(() => move(account, quiz, remove));
    } catch (error) {
      if (!isRefused(error)) {
        throw error;
      }
      recordAction("quiz.refused", {
        "quiz.id": quiz.id,
        "response.status": error.status,
      });
      continue;
    }
    onMoved(quiz);
  }
}

async function move(
  account: string,
  quiz: AccountQuiz,
  remove: MoveOptions["remove"],
) {
  // Twice does no harm: it fills only what is still empty in the account.
  await apiSend("POST", "/attempts", { account, body: quiz });
  // Its stars are there at once, even if the account can't be loaded again after this.
  const finished = await readAttempt(null, quiz.id);
  if (finished) {
    await saveAttempt(account, finished.attempt, finished.questions);
  }
  await deleteAttempt(null, quiz.id);
  await remove(quiz);
}
