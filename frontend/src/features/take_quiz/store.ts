/** The quizzes in progress, one for each mode, saved in the database of their owner so that they survive a refresh. */
import type { IDBPDatabase, IDBPObjectStore } from "idb";
import {
  isAhead,
  isFinished,
  toAccountQuiz,
  type Quiz,
} from "@/features/take_quiz/logic";
import type { Note } from "@/shared/account/send";
import { withDatabase, type Owner, type QuizDatabase } from "@/shared/database";
import type { QuizMode } from "@/shared/quiz_settings";

/**
 * Raise it only if this code can't go on with an older `Quiz`: a saved quiz in another format is
 * ignored, and its visitor loses it. A new optional field needs no new format.
 */
export const QUIZ_FORMAT = 4;

interface StoredQuiz {
  format: number;
  quiz: Quiz;
}

/** Another version of the app may have written it, so only the format is trusted. */
function isReadable(stored: unknown): stored is StoredQuiz {
  const { format, quiz } = (stored ?? {}) as Partial<StoredQuiz>;
  return format === QUIZ_FORMAT && typeof quiz === "object" && quiz !== null;
}

// Each write waits for the one before, so an older quiz can never land last.
let lastWrite = Promise.resolve();

function write(
  owner: Owner,
  action: Parameters<typeof withDatabase>[1],
): Promise<void> {
  lastWrite = lastWrite.then(async () => {
    try {
      await withDatabase(owner, action);
    } catch {
      // The page goes on from memory. Only a refresh would show the older state.
    }
  });
  return lastWrite;
}

/**
 * The saved quiz of a mode. Each mode is saved under its own name, e.g. "practice". Gives `null`
 * when there is none this code can read, or when IndexedDB doesn't work.
 */
export async function readQuiz(
  owner: Owner,
  mode: QuizMode,
): Promise<Quiz | null> {
  await lastWrite; // A quiz saved on this page counts, even while it's still being written.
  try {
    const stored = await withDatabase(owner, (db) => db.get("quizzes", mode));
    return isReadable(stored) && stored.quiz.mode === mode ? stored.quiz : null;
  } catch {
    return null;
  }
}

/**
 * Replaces the saved quiz of a mode with what `decide` makes of it: a quiz, or `null` for none. That's a single
 * transaction, so no other tab can write in between. In an account, it also notes what has to be sent.
 */
async function replace(
  owner: Owner,
  db: IDBPDatabase<QuizDatabase>,
  mode: QuizMode,
  decide: (saved: Quiz | null) => Quiz | null,
): Promise<void> {
  const tx = db.transaction(["quizzes", "unsent"], "readwrite");
  async function change() {
    const quizzes = tx.objectStore("quizzes");
    const stored = await quizzes.get(mode);
    const saved = isReadable(stored) ? stored.quiz : null;
    const quiz = decide(saved);
    if (quiz === saved) {
      return;
    }
    if (quiz) {
      await quizzes.put({ format: QUIZ_FORMAT, quiz }, mode);
    } else {
      await quizzes.delete(mode);
    }
    if (owner !== null) {
      await noteChange(tx.objectStore("unsent"), saved, quiz);
    }
  }
  await Promise.all([change(), tx.done]);
}

/** Notes what is new for the account (`shared/account/send.ts`). Going on to the next question is not. */
async function noteChange(
  unsent: IDBPObjectStore<
    QuizDatabase,
    ("quizzes" | "unsent")[],
    "unsent",
    "readwrite"
  >,
  saved: Quiz | null,
  quiz: Quiz | null,
): Promise<void> {
  const isOther = saved?.id !== quiz?.id;
  // Also if the account doesn't have it yet, because it may be on its way right now.
  if (saved && isOther && !isFinished(saved)) {
    await unsent.put({ deleted: true } satisfies Note, saved.id);
  }
  if (quiz && (isOther || quiz.answers.length > saved!.answers.length)) {
    const note = (await unsent.get(quiz.id)) as Note | undefined;
    const isNew = isOther || (!!note && "attempt" in note && note.isNew);
    const attempt = toAccountQuiz(quiz);
    await unsent.put({ attempt, isNew } satisfies Note, quiz.id);
  }
}

/** Saves a new quiz, in place of the one before. */
export function writeQuiz(owner: Owner, quiz: Quiz): Promise<void> {
  return write(owner, (db) => replace(owner, db, quiz.mode, () => quiz));
}

/**
 * Saves a quiz after a step, or deletes it if `after` is `null`. But if the saved quiz `isAhead` of `before`,
 * it stays as it is, because it's what the visitor has done in another tab. Gives what is saved then.
 */
export async function changeQuiz<T extends Quiz | null>(
  owner: Owner,
  before: Quiz,
  after: T,
): Promise<T | Quiz> {
  let result: T | Quiz = after;
  await write(owner, (db) =>
    replace(owner, db, before.mode, (saved) => {
      if (saved && isAhead(saved, before)) {
        result = saved;
      }
      return result;
    }),
  );
  return result;
}
