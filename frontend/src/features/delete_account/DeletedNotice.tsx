import { useEffect } from "react";
import { useSearchParams } from "react-router";

/** For the start page, where everybody ends whose account was deleted (`leaveDeletedAccount`): says so. */
export function DeletedNotice() {
  const [params] = useSearchParams();
  const isDeleted = params.get("account") === "deleted";

  // Taken out of the address at once, so that it's said only once. `SignInNotice` says why this isn't through the
  // router.
  useEffect(() => {
    if (isDeleted) window.history.replaceState(window.history.state, "", "/");
  }, [isDeleted]);

  return (
    isDeleted && (
      <p role="alert" className="notice">
        Your account was deleted.
      </p>
    )
  );
}
