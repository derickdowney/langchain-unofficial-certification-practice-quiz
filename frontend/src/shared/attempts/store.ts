/** Finished attempts, and the questions they asked, in the database of their owner. */
import type { Note } from "@/shared/account/send";
import type { AccountQuiz, Attempt } from "@/shared/attempts/attempt";
import { withDatabase, type Owner } from "@/shared/database";
import type { BankChoice, BankQuestion } from "@/shared/question_bank/bank";

// What is read here needs no check: every version of the app can read every attempt (attempt.ts).

/** An attempt with its questions, as the visitor saw them. */
export interface AttemptDetails {
  attempt: Attempt;
  /** `questions[i]` belongs to `attempt.answers[i]`. */
  questions: BankQuestion[];
}

/**
 * Every attempt, the newest first. It gives `null` as long as this browser doesn't have those of an account
 * (`accountHistory.ts`). It never throws: if IndexedDB doesn't work, there are none.
 */
export async function readAttempts(owner: Owner): Promise<Attempt[] | null> {
  try {
    const [attempts, loaded] = await withDatabase(owner, (db) => {
      const tx = db.transaction(["attempts", "loaded"]);
      return Promise.all([
        tx.objectStore("attempts").getAll() as Promise<Attempt[]>,
        tx.objectStore("loaded").get("attempts"),
        tx.done,
      ]);
    });
    return owner === null || loaded
      ? attempts.toSorted((a, b) => b.finished_at.localeCompare(a.finished_at))
      : null;
  } catch {
    return owner === null ? [] : null;
  }
}

/**
 * The questions of a quiz as the visitor saw them, from the store `revisions`. `null` if any of them isn't
 * there.
 */
export async function readQuestions(
  revisions: { get: (id: number) => Promise<unknown> },
  { answers }: AccountQuiz,
): Promise<BankQuestion[] | null> {
  const questions: BankQuestion[] = [];
  const found = await Promise.all(
    answers.map(({ revision_id }) => revisions.get(revision_id)),
  );
  for (const [i, { choice_order = [] }] of answers.entries()) {
    const question = found[i] as BankQuestion | undefined;
    if (!question) {
      return null;
    }
    const place = (choice: BankChoice) => choice_order.indexOf(choice.id);
    questions.push({
      ...question,
      // toSorted is stable, so without an order they stay in the bank's.
      choices: question.choices.toSorted((a, b) => place(a) - place(b)),
    });
  }
  return questions;
}

/** Never throws: `null` means that there is no such attempt, or that IndexedDB doesn't work. */
export async function readAttempt(
  owner: Owner,
  id: string,
): Promise<AttemptDetails | null> {
  try {
    return await withDatabase(owner, async (db) => {
      const tx = db.transaction(["attempts", "revisions"]);
      const attempt = await tx.objectStore("attempts").get(id);
      if (attempt === undefined) {
        return null;
      }
      const questions = await readQuestions(
        tx.objectStore("revisions"),
        attempt as Attempt,
      );
      return questions && { attempt: attempt as Attempt, questions };
    });
  } catch {
    return null;
  }
}

/**
 * Saves the attempt, and each of its questions under its revision ID. Many attempts share the same
 * questions, so each revision is stored once. A question is stored with its choices in the bank's
 * order, which their ids follow, not in the order one quiz showed them.
 *
 * Never throws: if IndexedDB doesn't work, the results still show, and the attempt is missing from
 * the history.
 */
export async function saveAttempt(
  owner: Owner,
  attempt: Attempt,
  questions: readonly BankQuestion[],
): Promise<void> {
  try {
    await withDatabase(owner, async (db) => {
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

/**
 * Deletes one attempt, for the one case where it's somewhere else by then: in an account. The questions go with the
 * last one. Never throws: if it doesn't work, the attempt stays.
 */
export async function deleteAttempt(owner: Owner, id: string): Promise<void> {
  try {
    await withDatabase(owner, async (db) => {
      const tx = db.transaction(["attempts", "revisions"], "readwrite");
      async function change() {
        const attempts = tx.objectStore("attempts");
        await attempts.delete(id);
        if ((await attempts.count()) === 0) {
          await tx.objectStore("revisions").clear();
        }
      }
      await Promise.all([change(), tx.done]);
    });
  } catch {
    // It's still in the history then, so the visitor sees it.
  }
}

/**
 * Deletes every attempt, and the questions they asked. Those that a full account has never had must not be sent to it
 * later, so their notes go too. Never throws: if it doesn't work, all of them stay.
 */
export async function clearAttempts(owner: Owner): Promise<void> {
  try {
    await withDatabase(owner, async (db) => {
      const tx = db.transaction(
        ["attempts", "revisions", "unsent"],
        "readwrite",
      );
      async function forgetFinished() {
        for await (const cursor of tx.objectStore("unsent")) {
          const note = cursor.value as Note;
          if ("attempt" in note && note.isNew && note.attempt.finished_at) {
            await cursor.delete();
          }
        }
      }
      await Promise.all([
        tx.objectStore("attempts").clear(),
        tx.objectStore("revisions").clear(),
        forgetFinished(),
        tx.done,
      ]);
    });
  } catch {
    // The history then shows them again, so the visitor sees it.
  }
}
