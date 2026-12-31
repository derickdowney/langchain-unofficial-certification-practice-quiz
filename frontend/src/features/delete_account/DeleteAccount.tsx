import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useRef } from "react";
import { accountQuery } from "@/shared/account/accountQuery";
import { leaveDeletedAccount } from "@/shared/account/leaveDeletedAccount";
import { inTurn } from "@/shared/account/send";
import { useAccount } from "@/shared/account/useAccount";
import { ApiError, apiSend } from "@/shared/api";
import { useAttempts } from "@/shared/attempts/useAttempts";

/**
 * For the page about the site: a button that deletes the account with everything in it, but asks first. There is
 * none if nobody is signed in.
 */
export function DeleteAccount() {
  const account = useAccount();
  const client = useQueryClient();
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const { mutate, isPending, isError } = useMutation({
    // In its turn, because an answer may still be on its way. After this, it would bring its quiz back.
    mutationFn: (account: string) =>
      inTurn(() => apiSend("DELETE", "/me", { account })),
    networkMode: "always", // Or it would wait for the network, instead of saying that it didn't work.
    onSuccess: (_, account) => leaveDeletedAccount(account),
    onError: async (error) => {
      // The session is over. If that's because an earlier try has worked, and only its answer got lost, then this
      // leaves the page as well.
      if (error instanceof ApiError && error.status === 401) {
        await client.refetchQueries({ queryKey: accountQuery.queryKey });
      }
    },
  });

  if (!account) {
    // Without a word, the missing button would look as if it had worked.
    return (
      isError && (
        <p role="alert">
          Your account wasn't deleted, because you've been signed out. Please
          sign in again.
        </p>
      )
    );
  }
  return (
    <>
      <button
        type="button"
        className="small-button"
        aria-haspopup="dialog"
        // Not `disabled`, which would take the focus away.
        aria-disabled={isPending}
        onClick={() => {
          if (!isPending) dialog.current?.showModal();
        }}
      >
        {isPending ? "Deleting…" : "Delete account"}
      </button>
      {isError && (
        <p role="alert">Deleting your account didn't work. Please try again.</p>
      )}

      {/* Like the question before the history is cleared. The first choice gets the focus, so Enter keeps the
          account, and so does Escape. */}
      <dialog
        ref={dialog}
        className="question-dialog"
        aria-labelledby={`${id}-question`}
        aria-describedby={`${id}-content`}
      >
        <h2 id={`${id}-question`}>
          Are you sure you want to delete your account?
        </h2>
        <p id={`${id}-content`}>
          <Content /> will be gone on all of your devices.
        </p>
        <button
          type="button"
          className="choice"
          onClick={() => dialog.current?.close()}
        >
          No, keep it
        </button>
        <button
          type="button"
          className="choice"
          onClick={() => {
            dialog.current?.close();
            mutate(account.id);
          }}
        >
          Yes, delete it
        </button>
      </dialog>
    </>
  );
}

/** E.g. "Your 12 quizzes, your stars, and your progress". There is no number until this browser has the history. */
function Content() {
  const history = useAttempts();
  const attempts = history?.status === "ready" ? history.data : null;
  const count = attempts?.length ?? 0;
  const quizzes =
    count === 1 ? "quiz" : count > 1 ? `${count} quizzes` : "quizzes";
  const hasStars = attempts?.some(({ mode }) => mode === "exam") ?? true;
  return `Your ${quizzes}${hasStars ? ", your stars," : ""} and your progress`;
}
