/** The finished quizzes of an account, between the server and this browser. */
import { inTurn, sendNotes } from "@/shared/account/send";
import { apiGet, apiSend } from "@/shared/api";
import {
  isAttempt,
  type AccountQuiz,
  type Attempt,
} from "@/shared/attempts/attempt";
import { clearAttempts } from "@/shared/attempts/store";
import { withDatabase } from "@/shared/database";
import type { BankQuestion } from "@/shared/question_bank/bank";
import { readStoredBank } from "@/shared/question_bank/store";

/**
 * Sends what the account doesn't have yet. Then this browser's copy of the history becomes the same as the
 * account's. If any of it fails, it throws, and the copy stays as it is.
 */
export function loadHistory(account: string): Promise<void> {
  return inTurn(async () => {
    await sendEverything(account);
    const before = await readSentIds(account);
    const answer = await apiGet<{ attempts: AccountQuiz[] }>("/attempts", {
      account,
    });
    const attempts = answer.attempts.filter(isAttempt);
    const questions = await loadNewQuestions(account, attempts);
    await replaceAttempts(account, before, attempts, questions);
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
  });
}

async function sendEverything(account: string): Promise<void> {
  if (!(await sendNotes(account))) {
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
  attempts: readonly Attempt[],
): Promise<BankQuestion[]> {
  const missing = new Set(
    attempts.flatMap(({ answers }) => answers.map((a) => a.revision_id)),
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
 * `before` are the quizzes that were here when the account was asked, and that it had. Only those can be deleted
 * now: others have been finished since, or have still to be sent.
 */
function replaceAttempts(
  account: string,
  before: readonly string[],
  attempts: readonly Attempt[],
  questions: readonly BankQuestion[],
): Promise<void> {
  const ids = new Set(attempts.map(({ id }) => id));
  const deletedElsewhere = before.filter((id) => !ids.has(id));
  return withDatabase(account, async (db) => {
    const tx = db.transaction(["attempts", "revisions", "loaded"], "readwrite");
    const store = tx.objectStore("attempts");
    const revisions = tx.objectStore("revisions");
    await Promise.all([
      ...deletedElsewhere.map((id) => store.delete(id)),
      ...attempts.map((attempt) => store.put(attempt, attempt.id)),
      ...questions.map((question) =>
        revisions.put(question, question.revision_id),
      ),
      tx.objectStore("loaded").put(true, "attempts"),
      tx.done,
    ]);
  });
}
