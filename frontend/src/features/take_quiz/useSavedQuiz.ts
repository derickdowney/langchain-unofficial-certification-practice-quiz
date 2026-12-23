import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isFinished, type Quiz } from "@/features/take_quiz/logic";
import { deleteQuiz, readQuiz, writeQuiz } from "@/features/take_quiz/store";
import type { QuizMode } from "@/shared/quiz_settings";

export interface SavedQuiz {
  /** `undefined` while it's being read, and `null` if there is none. */
  quiz: Quiz | null | undefined;
  /** Shows the quiz at once, and writes it to the database in the background. */
  save: (quiz: Quiz) => void;
  /** Deletes the quiz, in the same way. */
  remove: () => void;
}

/**
 * The saved quiz of a mode. While the page is open, the copy in memory counts, so a quiz also works where
 * IndexedDB is blocked.
 */
export function useSavedQuiz(mode: QuizMode): SavedQuiz {
  const client = useQueryClient();
  const queryKey = ["quiz", mode];
  const { data } = useQuery({
    queryKey,
    queryFn: async () => {
      const stored = await readQuiz(mode);
      // A quiz may have been started in the meantime.
      return client.getQueryData<Quiz>(queryKey) ?? stored;
    },
    networkMode: "always", // Or it would wait while the browser is offline.
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return {
    quiz: data,
    save: (quiz) => {
      client.setQueryData(queryKey, quiz);
      void writeQuiz(quiz);
    },
    remove: () => {
      client.setQueryData(queryKey, null);
      void deleteQuiz(mode);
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
