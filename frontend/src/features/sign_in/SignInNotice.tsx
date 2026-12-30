import { useEffect } from "react";
import { useSearchParams } from "react-router";
import { useAccount } from "@/shared/account/useAccount";

/**
 * For the start page, where every sign-in ends: says if it didn't work. `sign-in` in the address means that
 * the visitor comes from there.
 */
export function SignInNotice() {
  const [params] = useSearchParams();
  const signingIn = params.has("sign-in");
  const account = useAccount();

  // Taken out of the address at once, so that a reload doesn't show the notice again. Not through the
  // router: to the app that would be a new page, so it would open the disclaimer again. The router still has
  // the old address, so the notice stays until the visitor goes to another page.
  useEffect(() => {
    if (signingIn) window.history.replaceState(window.history.state, "", "/");
  }, [signingIn]);

  // Somebody may be signed in all the same, for example after the Back button has led through WorkOS's page
  // again. And right after signing in, it isn't known yet.
  return (
    signingIn &&
    account === null && (
      <p role="alert" className="sign-in-notice">
        Signing in didn't work. Please try again.
      </p>
    )
  );
}
