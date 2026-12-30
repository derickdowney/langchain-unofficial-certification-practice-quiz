import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAhead, isFinished, type Quiz } from "@/features/take_quiz/logic";
import { changeQuiz, readQuiz, writeQuiz } from "@/features/take_quiz/store";
import { send } from "@/shared/account/send";
import { useOwner } from "@/shared/account/useAccount";
import type { QuizMode } from "@/shared/quiz_settings";

export interface SavedQuiz {
  /** `undefined` while it's being read, and `null` if there is none. */
  quiz: Quiz | null | undefined;
  /** Reads it again, because another tab may have changed it. */
  reread: () => Promise<Quiz | null | undefined>;
  /** Shows a new quiz at once, and writes it to the database in the background. */
  start: (quiz: Quiz) => void;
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

interface Options {
  /** For the page of the quiz: its results stay there, even if another tab starts a new quiz. */
  keepResults?: boolean;
}

/** This tab's copy, unless another tab has got further. */
function latest(stored: Quiz | null, copy: Quiz | null | undefined) {
  return copy && !(stored && isAhead(stored, copy)) ? copy : stored;
}

/**
 * The saved quiz of a mode. While the page is open, the copy in memory counts, so a quiz also works where
 * IndexedDB is blocked. Each page that opens reads it again, and so does a tab that the visitor comes back
 * to: the visitor may have gone on in another tab.
 */
export function useSavedQuiz(
  mode: QuizMode,
  { keepResults = false }: Options = {},
): SavedQuiz {
  const owner = useOwner();
  const client = useQueryClient();
  const queryKey = ["quiz", owner, mode];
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
      !(keepResults && copy && isFinished(copy)),
  });

  async function change<T extends Quiz | null>(before: Quiz, after: T) {
    client.setQueryData(queryKey, after);
    const saved = await changeQuiz(owner, before, after);
    void send(owner);
    if (saved !== after) {
      // Not always the saved one, because the visitor may have taken another step here in the meantime.
      client.setQueryData(queryKey, latest(saved, inMemory()));
    }
    return saved;
  }

  return {
    quiz: data,
    reread: async () => (await refetch()).data,
    start: (quiz) => {
      client.setQueryData(queryKey, quiz);
      void writeQuiz(owner, quiz).then(() => send(owner));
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
