/** The quizzes in progress, one for each mode, saved in the browser's database so that it survives a refresh. */
import { isAhead, type Quiz } from "@/features/take_quiz/logic";
import { withDatabase } from "@/shared/database";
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

function write(action: Parameters<typeof withDatabase>[0]): Promise<void> {
  lastWrite = lastWrite.then(async () => {
    try {
      await withDatabase(action);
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
export async function readQuiz(mode: QuizMode): Promise<Quiz | null> {
  await lastWrite; // A quiz saved on this page counts, even while it's still being written.
  try {
    const stored = await withDatabase((db) => db.get("quizzes", mode));
    return isReadable(stored) && stored.quiz.mode === mode ? stored.quiz : null;
  } catch {
    return null;
  }
}

/** Saves a new quiz, in place of the one before. */
export function writeQuiz(quiz: Quiz): Promise<void> {
  const stored: StoredQuiz = { format: QUIZ_FORMAT, quiz };
  return write((db) => db.put("quizzes", stored, quiz.mode));
}

/**
 * Saves a quiz after a step, or deletes it if `after` is `null`. But if the saved quiz `isAhead` of `before`,
 * it stays as it is, because it's what the visitor has done in another tab. Gives what is saved then.
 */
export async function changeQuiz<T extends Quiz | null>(
  before: Quiz,
  after: T,
): Promise<T | Quiz> {
  let saved: T | Quiz = after;
  await write(async (db) => {
    // One transaction to look and to write, so that no other tab can write in between.
    const { store, done } = db.transaction("quizzes", "readwrite");
    async function change() {
      const stored = await store.get(before.mode);
      if (isReadable(stored) && isAhead(stored.quiz, before)) {
        saved = stored.quiz;
      } else if (after) {
        await store.put({ format: QUIZ_FORMAT, quiz: after }, before.mode);
      } else {
        await store.delete(before.mode);
      }
    }
    await Promise.all([change(), done]);
  });
  return saved;
}
