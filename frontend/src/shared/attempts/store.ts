/** Finished attempts, and the questions they asked, in the browser's database. */
import type { Attempt } from "@/shared/attempts/attempt";
import { withDatabase } from "@/shared/database";
import type { BankQuestion } from "@/shared/question_bank/bank";

/**
 * Saves the attempt, and each of its questions under its revision ID. Many attempts share the same
 * questions, so each revision is stored once. A question is stored with its choices in the bank's
 * order, which their ids follow, not in the order one quiz showed them.
 *
 * Never throws: if IndexedDB doesn't work, the results still show, and the attempt is missing from
 * the history.
 */
export async function saveAttempt(
  attempt: Attempt,
  questions: readonly BankQuestion[],
): Promise<void> {
  try {
    await withDatabase(async (db) => {
      const tx = db.transaction(["attempts", "revisions"], "readwrite");
      const revisions = tx.objectStore("revisions");
      await Promise.all([
        tx.objectStore("attempts").put(attempt, attempt.id),
        ...questions.map((question) =>
          revisions.put(
            {
              ...question,
              choices: question.choices.toSorted((a, b) => a.id - b.id),
            },
            question.revision_id,
          ),
        ),
        tx.done,
      ]);
    });
  } catch {
    // The attempt is lost. There's nothing the visitor could do about it.
  }
}
