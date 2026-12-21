import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Quiz } from "@/features/take_quiz/logic";
import { readQuiz, writeQuiz } from "@/features/take_quiz/store";

const queryKey = ["quiz", "practice"];

export interface SavedQuiz {
  /** `undefined` while it's being read, and `null` if there is none. */
  quiz: Quiz | null | undefined;
  /** Shows the quiz at once, and writes it to the database in the background. */
  save: (quiz: Quiz) => void;
}

/**
 * The saved quiz. While the page is open, the copy in memory counts, so a quiz also works where
 * IndexedDB is blocked.
 */
export function useSavedQuiz(): SavedQuiz {
  const client = useQueryClient();
  const { data } = useQuery({
    queryKey,
    queryFn: async () => {
      const stored = await readQuiz();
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
  };
}
