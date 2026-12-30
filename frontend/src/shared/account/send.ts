/** Sends an account what it doesn't have yet. */
import { ApiError, apiSend } from "@/shared/api";
import type { AccountQuiz } from "@/shared/attempts/attempt";
import { withDatabase, type Owner } from "@/shared/database";
import { recordAction } from "@/shared/telemetry";

/**
 * What the server doesn't have yet of a quiz. Each step in a quiz writes it to the store `unsent` together with
 * the quiz (`take_quiz/store.ts`), so nothing gets lost if the tab closes. It goes once the server has it.
 */
export type Note =
  | {
      attempt: AccountQuiz;
      /** The server doesn't know this quiz yet. If it does after all, sending all of it does no harm. */
      isNew: boolean;
    }
  | { deleted: true };

// Notes need no check when they're read: like attempts, they only ever gain optional fields.

let last: Promise<unknown> = Promise.resolve();

/**
 * Does this when everything before it is done. So an account's requests never overtake each other: an answer
 * can't arrive after the deletion of its quiz, and no older list replaces a newer one.
 */
export function inTurn<T>(action: () => Promise<T>): Promise<T> {
  const turn = last.then(action);
  last = turn.catch(() => {});
  return turn;
}

/** The sending that hasn't begun yet, by account. It takes along whatever is noted until then. */
const waiting = new Map<string, Promise<boolean>>();

/**
 * Sends everything that the account doesn't have yet, and gives `false` if that didn't work, for example without
 * a network. What is left goes along the next time. It never throws.
 */
export function send(owner: Owner): Promise<boolean> {
  if (owner === null) {
    return Promise.resolve(true); // The browser's own quizzes stay in the browser.
  }
  let next = waiting.get(owner);
  if (!next) {
    next = inTurn(() => {
      waiting.delete(owner);
      return sendNotes(owner);
    }).catch(() => false);
    waiting.set(owner, next);
  }
  return next;
}

/** Like `send`, for what is already in its turn. It throws if the browser's database is gone. */
export async function sendNotes(account: string): Promise<boolean> {
  let allSent = true;
  for (const id of await readIds(account)) {
    const outcome = await sendNote(account, id);
    if (outcome === "stop") {
      return false;
    }
    allSent &&= outcome === "done";
  }
  return allSent;
}

/** The quizzes with a note. A deleted one comes last: by then, the account has the one that replaced it. */
async function readIds(account: string): Promise<string[]> {
  try {
    return await withDatabase(account, async (db) => {
      const { store, done } = db.transaction("unsent");
      const [ids, notes] = await Promise.all([
        store.getAllKeys(),
        store.getAll() as Promise<Note[]>,
        done,
      ]);
      const isDeleted = (i: number) => "deleted" in notes[i];
      return [
        ...ids.filter((_, i) => !isDeleted(i)),
        ...ids.filter((_, i) => isDeleted(i)),
      ];
    });
  } catch {
    return []; // IndexedDB doesn't work, so nothing was noted. Or the account has been signed out.
  }
}

async function sendNote(
  account: string,
  id: string,
): Promise<"done" | "later" | "stop"> {
  // Only now, because there may have been another step since `readIds`.
  const note = (await withDatabase(account, (db) => db.get("unsent", id))) as
    Note | undefined;
  if (!note) {
    return "done"; // Another tab has sent it.
  }
  try {
    if ("deleted" in note) {
      await apiSend("DELETE", `/attempts/${id}`, { account });
    } else {
      await sendQuiz(account, note);
    }
  } catch (error) {
    const status = error instanceof ApiError ? error.status : null;
    if (status === null || status === 401) {
      return "stop"; // No network, or the session has ended. So no other note would get through either.
    }
    if (status >= 500 || status === 408 || status === 429) {
      return "later";
    }
    // The server would never take it, so it's given up.
    recordAction("quiz.refused", { "quiz.id": id, "response.status": status });
  }
  await removeNote(account, id, note);
  return "done";
}

async function sendQuiz(
  account: string,
  { attempt, isNew }: Extract<Note, { attempt: unknown }>,
): Promise<void> {
  if (!isNew) {
    const answers = attempt.answers
      .map(({ selected }) => selected)
      .filter((selected) => selected !== null);
    const body = { answers, finished_at: attempt.finished_at };
    try {
      await apiSend("POST", `/attempts/${attempt.id}/answers`, {
        account,
        body,
      });
      return;
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) {
        throw error;
      }
      // The account doesn't have the quiz, for example because it was deleted on another device.
    }
  }
  await apiSend("POST", "/attempts", { account, body: attempt });
}

/** Removes a note that was sent, unless there has been another step since. */
async function removeNote(account: string, id: string, sent: Note) {
  await withDatabase(account, async (db) => {
    const { store, done } = db.transaction("unsent", "readwrite");
    async function remove() {
      const note = (await store.get(id)) as Note | undefined;
      if (JSON.stringify(note) === JSON.stringify(sent)) {
        await store.delete(id);
      } else if (note && "attempt" in note && "attempt" in sent) {
        await store.put({ ...note, isNew: false }, id);
      }
    }
    await Promise.all([remove(), done]);
  });
}
