import { useMutation } from "@tanstack/react-query";
import { saveAccount } from "@/shared/account/store";
import { apiSend } from "@/shared/api";

/** Ends the session here, and then on WorkOS's page, which leads back to the start page. */
export function SignOut() {
  const { mutate, isPending, isSuccess, isError } = useMutation({
    mutationFn: () => apiSend<{ url: string }>("POST", "/sign-out"),
    networkMode: "always", // Or it would wait for the network, instead of saying that it didn't work.
    onSuccess: ({ url }) => {
      saveAccount(null); // The other tabs load themselves again. This page stays as it is until it's gone.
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
