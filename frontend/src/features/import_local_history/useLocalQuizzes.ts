import {
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { moveQuizzes } from "@/features/import_local_history/moveQuizzes";
import { saveDeclinedMove } from "@/shared/account/declinedMove";
import { isTooMuch } from "@/shared/account/send";
import { useOwner } from "@/shared/account/useAccount";
import type { AccountQuiz } from "@/shared/attempts/attempt";
import { readAttempts } from "@/shared/attempts/store";
import { loadAgain } from "@/shared/attempts/useAttempts";

/** The quizzes in progress are another slice, so the app passes in what this one needs of them. */
interface QuizzesInProgress {
  /** The browser's own unfinished quizzes, as an account takes them. */
  read: () => Promise<AccountQuiz[]>;
  /** Deletes a quiz that an account has now. */
  remove: (quiz: AccountQuiz) => Promise<void>;
}

/** What somebody who is signed in has only in this browser, because they weren't when they took these quizzes. */
export interface LocalQuizzes {
  /** Empty if nobody is signed in. While they move, all of them stay in it, so that no star seems to get lost. */
  quizzes: readonly AccountQuiz[];
  /** How many of them haven't moved yet. */
  left: number;
  isMoving: boolean;
  /** Why the last try has left some of them here: the account got full, or it just didn't work. */
  problem: "full" | "failed" | null;
  /** Moves them into the account. */
  move: () => void;
}

interface Move {
  account: string;
  quizzes: readonly AccountQuiz[];
}

const KEY = ["local-quizzes"];
const timeOf = (quiz: AccountQuiz) => quiz.finished_at ?? quiz.started_at;

export function useLocalQuizzes(inProgress: QuizzesInProgress): LocalQuizzes {
  const account = useOwner();
  const client = useQueryClient();
  const { data: here = [] } = useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const finished: AccountQuiz[] = (await readAttempts(null)) ?? [];
      // The oldest first.
      return [...finished, ...(await inProgress.read())].toSorted((a, b) =>
        timeOf(a).localeCompare(timeOf(b)),
      );
    },
    enabled: account !== null,
    networkMode: "always",
  });

  const { mutate, isIdle, error } = useMutation({
    mutationKey: KEY,
    mutationFn: async ({ account, quizzes }: Move) => {
      try {
        await moveQuizzes(account, quizzes, {
          remove: inProgress.remove,
          onMoved: ({ id }) =>
            client.setQueryData<AccountQuiz[]>(KEY, (here) =>
              here?.filter((quiz) => quiz.id !== id),
            ),
        });
      } finally {
        await client.invalidateQueries({ queryKey: ["attempts", account] });
        // If this page was reading them just now, it may have missed that one of them has moved.
        await client.invalidateQueries({ queryKey: KEY });
      }
      await loadAgain(client, account); // Only this brings the unfinished ones.
    },
    networkMode: "always", // Or it would wait for the network, instead of saying that it didn't work.
  });
  // It goes on if the visitor opens another page, so that one knows of it too.
  const [moving] = useMutationState({
    filters: { mutationKey: KEY, status: "pending" },
    select: ({ state }) => (state.variables as Move).quizzes,
  });
  const quizzes = account === null ? [] : (moving ?? here);
  const hasFailed = !isIdle && !moving && quizzes.length > 0;

  return {
    quizzes,
    left: here.length,
    isMoving: moving !== undefined,
    problem: hasFailed ? (isTooMuch(error) ? "full" : "failed") : null,
    move: () => {
      if (account === null || moving) {
        return;
      }
      saveDeclinedMove(account, false);
      mutate({ account, quizzes });
    },
  };
}
