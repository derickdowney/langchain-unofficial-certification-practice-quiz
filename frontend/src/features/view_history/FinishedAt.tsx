import type { Attempt } from "@/shared/attempts/attempt";

/** When an attempt was finished, in the visitor's own language and time zone. */
export function FinishedAt({ attempt }: { attempt: Attempt }) {
  return (
    <time dateTime={attempt.finished_at}>
      {new Date(attempt.finished_at).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })}
    </time>
  );
}
