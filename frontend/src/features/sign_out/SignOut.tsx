import { useMutation } from "@tanstack/react-query";
import { send } from "@/shared/account/send";
import { saveAccount, type Account } from "@/shared/account/store";
import { apiSend } from "@/shared/api";
import { deleteAccountDatabase } from "@/shared/database";

/**
 * Ends the session here, and then on WorkOS's page, which leads back to the start page. Nothing of the
 * account stays in this browser. So if there is something that the account doesn't have yet, and can't get now,
 * the visitor stays signed in. But what a full account has no room for is lost, and the page has said so
 * (`FullNotice`). Only the ID of an account that didn't want the browser's own quizzes stays (`declinedMove.ts`).
 */
export function SignOut({ account }: { account: Account }) {
  const { mutate, isPending, isSuccess, isError } = useMutation({
    mutationFn: async () => {
      if (!(await send(account.id)).all) {
        throw new Error("The account doesn't have everything yet");
      }
      return apiSend<{ url: string }>("POST", "/sign-out");
    },
    networkMode: "always", // Or it would wait for the network, instead of saying that it didn't work.
    onSuccess: async ({ url }) => {
      saveAccount(null); // The other tabs load themselves again. This page stays as it is until it's gone.
      await deleteAccountDatabase(account.id);
      // The Back button can bring this page back just as it is now. That's of no use, even if the same person
      // has signed in again.
      window.addEventListener("pageshow", () => window.location.reload());
      window.location.assign(url);
    },
  });
  const leaving = isPending || isSuccess;

  return (
    <>
      <button
        type="button"
        className="sign-out"
        // Not `disabled`, which would take the focus away.
        aria-disabled={leaving}
        onClick={() => {
          // A second answer would lead past WorkOS's page, and the session there would go on.
          if (!leaving) mutate();
        }}
      >
        {leaving ? "Signing out…" : "Sign out"}
      </button>
      {isError && (
        <span role="alert" className="sign-out-error">
          Signing out didn't work. Please try again.
        </span>
      )}
    </>
  );
}
