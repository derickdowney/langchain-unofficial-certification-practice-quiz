import type { HistoryNotReady } from "@/shared/attempts/useAttempts";

/** For each page about the history, as long as this browser doesn't have the account's quizzes. */
export function HistoryNotLoaded({ state }: { state: HistoryNotReady }) {
  if (state.status === "loading") {
    return <p>Loading your history…</p>;
  }
  return (
    <>
      <p>Your history couldn't be loaded.</p>
      <button type="button" className="primary-button" onClick={state.retry}>
        Try again
      </button>
    </>
  );
}
