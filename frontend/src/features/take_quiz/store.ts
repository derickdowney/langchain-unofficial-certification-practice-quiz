/** The quizzes in progress, one for each mode, saved in the database of their owner so that they survive a refresh. */
import type { IDBPDatabase, IDBPObjectStore } from "idb";
import type { BeforeLoad } from "@/features/take_quiz/chooseQuiz";
import {
  isAhead,
  isFinished,
  toAccountQuiz,
  type Quiz,
} from "@/features/take_quiz/logic";
import type { Note } from "@/shared/account/send";
import { givenAnswers, type AccountQuiz } from "@/shared/attempts/attempt";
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
  const written = lastWrite;
  await written; // A quiz saved on this page counts, even while it's still being written.
  let quiz: Quiz | null = null;
  try {
    const stored = await withDatabase(owner, (db) => db.get("quizzes", mode));
    quiz = isReadable(stored) && stored.quiz.mode === mode ? stored.quiz : null;
  } catch {
    // As if there were none.
  }
  // Something may have been saved since the read began.
  return lastWrite === written ? quiz : readQuiz(owner, mode);
}

type UnsentStore = IDBPObjectStore<
  QuizDatabase,
  ("quizzes" | "unsent")[],
  "unsent",
  "readwrite"
>;

/**
 * Replaces the saved quiz of a mode with what `decide` makes of it: a quiz, or `null` for none. If that changes
 * something in an account, `note` says what has to be sent. It's a single transaction, so no other tab can
 * write in between.
 */
async function replace(
  owner: Owner,
  db: IDBPDatabase<QuizDatabase>,
  mode: QuizMode,
  decide: (saved: Quiz | null) => Quiz | null,
  note?: (unsent: UnsentStore, saved: Quiz | null) => Promise<unknown>,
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
      await note?.(tx.objectStore("unsent"), saved);
    }
  }
  await Promise.all([change(), tx.done]);
}

// The notes for the account (`shared/account/send.ts`).

/** A new quiz, or a new answer. Going on to the next question is nothing new for the account. */
async function noteQuiz(unsent: UnsentStore, quiz: Quiz, saved: Quiz | null) {
  const isOther = saved?.id !== quiz.id;
  if (isOther || quiz.answers.length > saved.answers.length) {
    const note = (await unsent.get(quiz.id)) as Note | undefined;
    const isNew = isOther || (!!note && "attempt" in note && note.isNew);
    const attempt = toAccountQuiz(quiz);
    await unsent.put({ attempt, isNew } satisfies Note, quiz.id);
  }
}

/** Also if the account doesn't have the quiz yet, because it may be on its way right now. */
async function noteDeletion(unsent: UnsentStore, quiz: Quiz) {
  if (isFinished(quiz)) {
    return; // It belongs to the history.
  }
  // Without an answer here, nobody has told the visitor that there are some to lose.
  const ifUnanswered = quiz.answers.length === 0;
  await unsent.put({ deleted: true, ifUnanswered } satisfies Note, quiz.id);
}

/**
 * Saves a new quiz, in place of the one before. `replaced` is the quiz that the visitor agreed to lose. Any
 * other one stays in the account: it has come from there in the meantime.
 */
export function writeQuiz(
  owner: Owner,
  quiz: Quiz,
  replaced: Quiz | null = null,
): Promise<void> {
  return write(owner, (db) =>
    replace(
      owner,
      db,
      quiz.mode,
      () => quiz,
      async (unsent, saved) => {
        await noteQuiz(unsent, quiz, saved);
        if (replaced) await noteDeletion(unsent, replaced);
      },
    ),
  );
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
    replace(
      owner,
      db,
      before.mode,
      (saved) => {
        // An older one can also be there. It has come from the account, and nobody has asked to delete it.
        const isAnother = after === null && saved?.id !== before.id;
        if (saved && (isAnother || isAhead(saved, before))) {
          result = saved;
        }
        return result;
      },
      (unsent, saved) =>
        after ? noteQuiz(unsent, after, saved) : noteDeletion(unsent, before),
    ),
  );
  return result;
}

/** What is here of an account, right before it's asked for its quizzes. */
export async function readBeforeLoad(account: string): Promise<BeforeLoad> {
  await lastWrite;
  return withDatabase(account, async (db) => {
    const tx = db.transaction(["quizzes", "unsent"]);
    const [stored, unsent] = await Promise.all([
      tx.objectStore("quizzes").getAll(),
      tx.objectStore("unsent").getAllKeys(),
      tx.done,
    ]);
    const quizzes = stored.filter(isReadable).map(({ quiz }) => quiz);
    return {
      settled: quizzes.filter(({ id }) => !unsent.includes(id)),
      known: [...quizzes.map(({ id }) => id), ...unsent],
    };
  });
}

/** Saves what `choose` makes of the quiz of a mode, once the account's are here. So it leaves no note. */
export function takeFromAccount(
  account: string,
  mode: QuizMode,
  choose: (saved: Quiz | null) => Quiz | null,
): Promise<void> {
  return write(account, (db) => replace(account, db, mode, choose));
}

/** The browser's own quizzes in progress, for moving them into an account. That's another slice. */
export const localQuizzes = {
  /** The unfinished ones, as an account takes them. */
  read: async (): Promise<AccountQuiz[]> => {
    const quizzes = [
      await readQuiz(null, "exam"),
      await readQuiz(null, "practice"),
    ];
    return quizzes
      .filter((quiz) => quiz !== null)
      .filter((quiz) => !isFinished(quiz))
      .map(toAccountQuiz);
  },

  /**
   * Deletes a quiz that an account has now. It can also be a finished one, whose results are still on its page. If
   * another tab has got further with it by then, it stays.
   */
  remove: (quiz: AccountQuiz): Promise<void> => {
    const answered = givenAnswers(quiz).length;
    return write(null, (db) =>
      replace(null, db, quiz.mode, (saved) =>
        saved?.id === quiz.id && saved.answers.length <= answered
          ? null
          : saved,
      ),
    );
  },
};
