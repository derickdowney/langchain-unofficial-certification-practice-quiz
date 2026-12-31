/** Sends an account what it doesn't have yet. */
import { setFullAccount } from "@/shared/account/fullAccount";
import { ApiError, apiGet, apiSend } from "@/shared/api";
import { givenAnswers, type AccountQuiz } from "@/shared/attempts/attempt";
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
  | {
      deleted: true;
      /** Only if the account has no answer to it either. The visitor couldn't know of one. */
      ifUnanswered?: boolean;
    };

// Notes need no check when they're read: like attempts, they only ever gain optional fields.

/** How it went. */
export interface Sent {
  /**
   * Whether the account has everything now, apart from quizzes that it has no room for. What is left goes along the
   * next time.
   */
  all: boolean;
  /**
   * Whether another device was faster, with an answer or with a new quiz. Then the copies in this browser are
   * out of date, and the account has to be loaded again.
   */
  hasNews: boolean;
}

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
const waiting = new Map<string, Promise<Sent>>();

/** Sends everything that the account doesn't have yet. It never throws, not even without a network. */
export function send(owner: Owner): Promise<Sent> {
  if (owner === null) {
    return Promise.resolve({ all: true, hasNews: false }); // The browser's own quizzes stay in the browser.
  }
  let next = waiting.get(owner);
  if (!next) {
    next = inTurn(() => {
      waiting.delete(owner);
      return sendNotes(owner);
    }).catch(() => ({ all: false, hasNews: false }));
    waiting.set(owner, next);
  }
  return next;
}

/** Like `send`, for what is already in its turn. It throws if the browser's database is gone. */
export async function sendNotes(account: string): Promise<Sent> {
  const sent = { all: true, hasNews: false };
  let isFull = false;
  for (const id of await readIds(account)) {
    const outcome = await sendNote(account, id, isFull);
    if (outcome === "later" || outcome === "stop") sent.all = false;
    if (outcome === "news") sent.hasNews = true;
    if (outcome === "full") isFull = true;
    if (outcome === "stop") break;
  }
  return sent;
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

/** Whether the account has no room for this new quiz. */
export function isTooMuch(error: unknown): boolean {
  return error instanceof ApiError && error.status === 413;
}

/** Whether the server would never take this, however often it's sent. After any other error, it can work later. */
export function isRefused(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    error.status < 500 &&
    ![401, 408, 429].includes(error.status) &&
    !isTooMuch(error)
  );
}

/** Saves a whole quiz in the account. Gives every answer to it that the account has then. */
export async function saveQuiz(
  account: string,
  quiz: AccountQuiz,
): Promise<number[][]> {
  try {
    const options = { account, body: quiz };
    const saved = await apiSend<SavedAnswers>("POST", "/attempts", options);
    setFullAccount(null);
    return saved.answers;
  } catch (error) {
    if (isTooMuch(error)) setFullAccount(account);
    throw error;
  }
}

/** With `isFull`, there was no room for another quiz a moment ago. */
async function sendNote(
  account: string,
  id: string,
  isFull: boolean,
): Promise<"done" | "news" | "full" | "later" | "stop"> {
  // Only now, because there may have been another step since `readIds`.
  const note = (await withDatabase(account, (db) => db.get("unsent", id))) as
    Note | undefined;
  if (!note) {
    return "done"; // Another tab has sent it.
  }
  if (isFull && "attempt" in note && note.isNew) {
    return "full"; // Or each answer would cost a request for every quiz that waits.
  }
  let hasNews = false;
  try {
    if ("deleted" in note) {
      const query = note.ifUnanswered ? "?if_unanswered=true" : "";
      await apiSend("DELETE", `/attempts/${id}${query}`, { account });
    } else {
      hasNews = await sendQuiz(account, note);
    }
  } catch (error) {
    if (!(error instanceof ApiError) || error.status === 401) {
      return "stop"; // No network, or the session has ended. So no other note would get through either.
    }
    if (isTooMuch(error)) {
      return "full"; // Its note stays, so it's saved once there is room.
    }
    if (!isRefused(error)) {
      return "later";
    }
    // It's given up.
    const { status } = error;
    recordAction("quiz.refused", { "quiz.id": id, "response.status": status });
  }
  await removeNote(account, id, note);
  return hasNews ? "news" : "done";
}

/** What the server answers: every answer that the account has now. The first one to a question counts. */
interface SavedAnswers {
  answers: number[][];
}

/** Gives whether another device was faster. */
async function sendQuiz(
  account: string,
  { attempt, isNew }: Extract<Note, { attempt: unknown }>,
): Promise<boolean> {
  const answers = givenAnswers(attempt);
  const areOthers = (saved: number[][]) =>
    JSON.stringify(saved) !== JSON.stringify(answers);
  if (!isNew) {
    const body = { answers, finished_at: attempt.finished_at };
    try {
      const saved = await apiSend<SavedAnswers>(
        "POST",
        `/attempts/${attempt.id}/answers`,
        { account, body },
      );
      return areOthers(saved.answers);
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) {
        throw error;
      }
    }
    // The account doesn't have the quiz any more.
    if (await isReplaced(account, attempt)) {
      return true;
    }
    // It was deleted on another device. But the visitor goes on with it here, so it's saved again.
  }
  return areOthers(await saveQuiz(account, attempt));
}

/**
 * Whether another device has started a newer quiz in place of this one. The visitor has agreed there to lose its
 * answers. But a finished quiz is never given up, because it belongs to the history.
 */
async function isReplaced(
  account: string,
  { mode, started_at, finished_at }: AccountQuiz,
): Promise<boolean> {
  if (finished_at !== null) {
    return false;
  }
  const { attempts } = await apiGet<{ attempts: AccountQuiz[] }>("/attempts", {
    account,
  });
  return attempts.some(
    (other) =>
      other.mode === mode &&
      other.finished_at === null &&
      other.started_at > started_at,
  );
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
