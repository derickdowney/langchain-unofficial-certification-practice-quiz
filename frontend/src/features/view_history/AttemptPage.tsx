import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import { FinishedAt } from "@/features/view_history/FinishedAt";
import { describeAttempt } from "@/features/view_history/logic";
import type { AttemptDetails } from "@/shared/attempts/store";
import { useAttempt } from "@/shared/attempts/useAttempts";
import { KeyCap } from "@/shared/ui/KeyCap";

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
  const details = useAttempt(id);
  if (details === undefined) {
    return <main />; // Reading it takes a few milliseconds.
  }
  if (details === null) {
    return (
      <main>
        <p>This quiz isn't in your history.</p>
        <Link to="/history" aria-keyshortcuts="1">
          <KeyCap name="1" />
          Your history
        </Link>
      </main>
    );
  }
  const { name, chosen } = describeAttempt(details.attempt);
  const about = (
    <p className="attempt-about">
      {chosen ? `${name}: ${chosen}` : name}
      <br />
      <FinishedAt attempt={details.attempt} />
    </p>
  );
  return <main>{renderResults(details, about)}</main>;
}
