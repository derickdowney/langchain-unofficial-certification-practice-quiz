import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import {
  isAhead,
  isFinished,
  type Quiz,
  type QuizNotice,
} from "@/features/take_quiz/logic";
import { changeQuiz, readQuiz, writeQuiz } from "@/features/take_quiz/store";
import { send } from "@/shared/account/send";
import { useOwner } from "@/shared/account/useAccount";
import { loadAgain } from "@/shared/attempts/useAttempts";
import type { Owner } from "@/shared/database";
import type { QuizMode } from "@/shared/quiz_settings";

export interface SavedQuiz {
  /** `undefined` while it's being read, and `null` if there is none. */
  quiz: Quiz | null | undefined;
  /** Reads it again, because another tab may have changed it. */
  reread: () => Promise<Quiz | null | undefined>;
  /**
   * Shows a new quiz at once, and writes it to the database in the background. `replaced` is the quiz that the
   * visitor loses by that.
   */
  start: (quiz: Quiz, replaced: Quiz | null) => void;
  /** Takes a step in the quiz, in the same way. */
  take: (step: (quiz: Quiz) => Quiz) => Promise<Step | null>;
  /** Deletes the quiz, in the same way. If another tab has got further with it, it stays. */
  remove: () => void;
}

export interface Step {
  before: Quiz;
  after: Quiz;
  /** `after`. But if another tab has got further, the step doesn't count, and this is that tab's quiz. */
  saved: Quiz;
}

/** Where the quiz is kept while the site is open. */
export const quizKey = (owner: Owner, mode: QuizMode) => ["quiz", owner, mode];

/** The page of a quiz. */
interface QuizPage {
  owner: Owner;
  mode: QuizMode;
  /** Shows the visitor what they have done on another device. */
  tell: (notice: QuizNotice) => void;
}

let openPage: QuizPage | null = null;

/** The page of this quiz, or `null` if it isn't open. */
export function pageOf(owner: Owner, mode: QuizMode): QuizPage | null {
  return openPage?.owner === owner && openPage.mode === mode ? openPage : null;
}

/**
 * For the page of a quiz. As long as it's open, its results stay, even if a new quiz starts elsewhere. `tell`
 * is called when another device has changed the quiz on the screen.
 */
export function useQuizPage(mode: QuizMode, tell: QuizPage["tell"]) {
  const owner = useOwner();
  useEffect(() => {
    const page = { owner, mode, tell };
    openPage = page;
    return () => {
      if (openPage === page) openPage = null;
    };
  }, [owner, mode, tell]);
}

/** This tab's copy, unless another tab has got further. */
function latest(stored: Quiz | null, copy: Quiz | null | undefined) {
  if (!stored || !copy) {
    return copy ?? stored;
  }
  // After a finished quiz, any other one goes on. The account can have an older one.
  const isNext = isFinished(copy) && stored.id !== copy.id;
  return isNext || isAhead(stored, copy) ? stored : copy;
}

/**
 * The saved quiz of a mode. While the page is open, the copy in memory counts, so a quiz also works where
 * IndexedDB is blocked. Each page that opens reads it again, and so does a tab that the visitor comes back
 * to: the visitor may have gone on in another tab.
 */
export function useSavedQuiz(mode: QuizMode): SavedQuiz {
  const owner = useOwner();
  const client = useQueryClient();
  const queryKey = quizKey(owner, mode);
  // Right after a step, `data` below is still the quiz before it.
  const inMemory = () => client.getQueryData<Quiz | null>(queryKey);
  const { data, refetch } = useQuery({
    queryKey,
    // The copy as it is after reading, because the visitor may have gone on in the meantime.
    queryFn: async () => latest(await readQuiz(owner, mode), inMemory()),
    // If somebody is signed in or out while the page is open, the quiz from before stays until the new one is
    // read. Without it, the start page would take its settings away, and forget what is chosen there.
    placeholderData: (before, query) =>
      query?.queryKey[2] === mode ? before : undefined,
    networkMode: "always", // Or it would wait while the browser is offline.
    gcTime: Infinity,
    refetchOnWindowFocus: ({ state: { data: copy } }) =>
      !(copy && isFinished(copy) && pageOf(owner, mode)),
  });

  /** Sends what is new to the account. If another device was faster, this browser follows (`followAccount`). */
  async function sync() {
    const { hasNews } = await send(owner);
    if (hasNews) await loadAgain(client, owner);
  }

  async function change<T extends Quiz | null>(before: Quiz, after: T) {
    client.setQueryData(queryKey, after);
    const saved = await changeQuiz(owner, before, after);
    void sync();
    if (saved !== after) {
      // Not always the saved one, because the visitor may have taken another step here in the meantime.
      client.setQueryData(queryKey, latest(saved, inMemory()));
    }
    return saved;
  }

  return {
    quiz: data,
    reread: async () => (await refetch()).data,
    start: (quiz, replaced) => {
      client.setQueryData(queryKey, quiz);
      void writeQuiz(owner, quiz, replaced).then(sync);
    },
    take: async (step) => {
      const before = inMemory();
      const after = before && step(before);
      if (!before || !after || after === before) {
        return null;
      }
      return { before, after, saved: await change(before, after) };
    },
    remove: () => {
      const quiz = inMemory();
      if (quiz) void change(quiz, null);
    },
  };
}

/**
 * Deletes the last quiz of each mode, if it's finished. Its page still has the results, so the browser's
 * Back button would lead to them after the visitor has cleared the history.
 */
export function useDeleteFinishedQuizzes(): () => void {
  const quizzes = [useSavedQuiz("exam"), useSavedQuiz("practice")];
  return () => {
    for (const { quiz, remove } of quizzes) {
      if (quiz && isFinished(quiz)) remove();
    }
  };
}

/**
 * The unfinished quiz of each mode that has one, for the start page to offer. Undefined while the
 * browser's database is read.
 */
export function useUnfinishedQuizzes(): Quiz[] | undefined {
  const exam = useSavedQuiz("exam").quiz;
  const practice = useSavedQuiz("practice").quiz;
  if (exam === undefined || practice === undefined) {
    return undefined;
  }
  return [exam, practice]
    .filter((quiz) => quiz !== null)
    .filter((quiz) => !isFinished(quiz));
}
