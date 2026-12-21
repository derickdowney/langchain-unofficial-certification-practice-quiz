/** The quizzes in progress, one for each mode, saved in the browser's database so that it survives a refresh. */
import type { Quiz } from "@/features/take_quiz/logic";
import { withDatabase } from "@/shared/database";
import type { QuizMode } from "@/shared/quiz_settings";

/** Raise it whenever `Quiz` changes. A saved quiz in another format is ignored. */
export const QUIZ_FORMAT = 3;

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

export function writeQuiz(quiz: Quiz): Promise<void> {
  const stored: StoredQuiz = { format: QUIZ_FORMAT, quiz };
  lastWrite = lastWrite.then(async () => {
    try {
      await withDatabase((db) => db.put("quizzes", stored, quiz.mode));
    } catch {
      // The quiz goes on in memory. Only a refresh would lose it.
    }
  });
  return lastWrite;
}
