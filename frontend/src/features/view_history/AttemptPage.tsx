import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import { describeAttempt } from "@/shared/attempts/describe";
import { FinishedAt } from "@/shared/attempts/FinishedAt";
import { HistoryNotLoaded } from "@/shared/attempts/HistoryNotLoaded";
import type { AttemptDetails } from "@/shared/attempts/store";
import { useAttempt } from "@/shared/attempts/useAttempts";

interface AttemptPageProps {
  /**
   * Shows the results, with `about` below their heading: what the quiz was, and when. The results are
   * another slice, so the host passes them in.
   */
  renderResults: (details: AttemptDetails, about: ReactNode) => ReactNode;
}

/** One finished quiz from the history, with the results as they were right after it. */
export function AttemptPage({ renderResults }: AttemptPageProps) {
  const { id = "" } = useParams();
  const state = useAttempt(id);
  if (state === undefined) {
    return <main />; // Reading it takes a few milliseconds.
  }
  if (state.status !== "ready") {
    return (
      <main>
        <HistoryNotLoaded state={state} />
      </main>
    );
  }
  const details = state.data;
  if (details === null) {
    return (
      <main>
        <p>This quiz isn't in your history.</p>
        <Link to="/history">Your history</Link>
      </main>
    );
  }
  const about = (
    <p className="attempt-about">
      {describeAttempt(details.attempt).title}
      <br />
      <FinishedAt attempt={details.attempt} />
    </p>
  );
  return <main>{renderResults(details, about)}</main>;
}
