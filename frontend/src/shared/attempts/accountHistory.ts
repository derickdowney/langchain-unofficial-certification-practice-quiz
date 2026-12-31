/** An account's quizzes, between the server and this browser. */
import { setFullAccount } from "@/shared/account/fullAccount";
import { inTurn, sendNotes } from "@/shared/account/send";
import { apiGet, apiSend } from "@/shared/api";
import { isAttempt, type AccountQuiz } from "@/shared/attempts/attempt";
import { clearAttempts, readQuestions } from "@/shared/attempts/store";
import { withDatabase } from "@/shared/database";
import type { BankQuestion } from "@/shared/question_bank/bank";
import { readStoredBank } from "@/shared/question_bank/store";

/** What the account has, for the quizzes in progress. */
export interface LoadedQuizzes {
  /** Every quiz, finished or not. */
  quizzes: AccountQuiz[];
  /** The questions of each unfinished one, as the visitor saw them, by the quiz's ID. */
  questions: Map<string, BankQuestion[]>;
}

/**
 * Quizzes in progress are a slice of their own, so a load only tells it: right before the account is asked, and
 * then, through the function that this gives back, what it has.
 */
export type OnLoad = () => Promise<(loaded: LoadedQuizzes) => Promise<void>>;

/**
 * Sends what the account doesn't have yet. Then this browser's copy of the history becomes the same as the
 * account's. If any of it fails, it throws, and the copy stays as it is.
 */
export function loadHistory(account: string, onLoad: OnLoad): Promise<void> {
  return inTurn(async () => {
    await sendEverything(account);
    const before = await readSentIds(account);
    const onLoaded = await onLoad();
    const { attempts: quizzes } = await apiGet<{ attempts: AccountQuiz[] }>(
      "/attempts",
      { account },
    );
    const newQuestions = await loadNewQuestions(account, quizzes);
    const questions = await save(account, before, quizzes, newQuestions);
    await onLoaded({ quizzes, questions });
  });
}

/**
 * Deletes the finished quizzes in the account, and then in this browser. If the server can't do it, it throws,
 * and all of them stay.
 */
export function clearHistory(account: string): Promise<void> {
  return inTurn(async () => {
    await sendEverything(account); // Later, it would bring a quiz back.
    await apiSend("DELETE", "/attempts", { account });
    await clearAttempts(account);
    // There is room again, also for an unfinished quiz that had none.
    setFullAccount(null);
    await sendNotes(account);
  });
}

async function sendEverything(account: string): Promise<void> {
  if (!(await sendNotes(account)).all) {
    throw new Error("The account doesn't have everything yet");
  }
}

/** The finished quizzes in this browser that the account has had. */
function readSentIds(account: string): Promise<string[]> {
  return withDatabase(account, async (db) => {
    const tx = db.transaction(["attempts", "unsent"]);
    const [ids, unsent] = await Promise.all([
      tx.objectStore("attempts").getAllKeys(),
      tx.objectStore("unsent").getAllKeys(),
      tx.done,
    ]);
    return ids.filter((id) => !unsent.includes(id));
  });
}

/**
 * The questions of these quizzes that this browser hasn't kept yet. Most are in the question bank. The server
 * has the others, which have changed since.
 */
async function loadNewQuestions(
  account: string,
  quizzes: readonly AccountQuiz[],
): Promise<BankQuestion[]> {
  const missing = new Set(
    quizzes.flatMap(({ answers }) => answers.map((a) => a.revision_id)),
  );
  for (const id of await withDatabase(account, (db) =>
    db.getAllKeys("revisions"),
  )) {
    missing.delete(id);
  }
  const stored = await readStoredBank();
  const questions = (stored?.bank.questions ?? []).filter(({ revision_id }) =>
    missing.delete(revision_id),
  );
  const ids = [...missing];
  while (ids.length > 0) {
    // The server gives 100 at most.
    const query = ids.splice(0, 100).map((id) => `id=${id}`);
    const answer = await apiGet<{ questions: BankQuestion[] }>(
      `/question-revisions?${query.join("&")}`,
      { account },
    );
    questions.push(...answer.questions);
  }
  return questions;
}

/**
 * Replaces the finished quizzes, and gives the questions of the others. `before` are those that were here when
 * the account was asked, and that it had. Only they can be deleted now: others have been finished since, or have
 * still to be sent.
 */
function save(
  account: string,
  before: readonly string[],
  quizzes: readonly AccountQuiz[],
  newQuestions: readonly BankQuestion[],
): Promise<LoadedQuizzes["questions"]> {
  const attempts = quizzes.filter(isAttempt);
  const ids = new Set(attempts.map(({ id }) => id));
  const deletedElsewhere = before.filter((id) => !ids.has(id));
  return withDatabase(account, async (db) => {
    const tx = db.transaction(["attempts", "revisions", "loaded"], "readwrite");
    const store = tx.objectStore("attempts");
    const revisions = tx.objectStore("revisions");
    async function change() {
      await Promise.all([
        ...deletedElsewhere.map((id) => store.delete(id)),
        ...attempts.map((attempt) => store.put(attempt, attempt.id)),
        ...newQuestions.map((question) =>
          revisions.put(question, question.revision_id),
        ),
        tx.objectStore("loaded").put(true, "attempts"),
      ]);
      // In the same transaction, because "Clear history" in another tab deletes the questions.
      const questions: LoadedQuizzes["questions"] = new Map();
      for (const quiz of quizzes.filter((quiz) => !isAttempt(quiz))) {
        const asked = await readQuestions(revisions, quiz);
        if (asked) questions.set(quiz.id, asked);
      }
      return questions;
    }
    const [questions] = await Promise.all([change(), tx.done]);
    return questions;
  });
}
