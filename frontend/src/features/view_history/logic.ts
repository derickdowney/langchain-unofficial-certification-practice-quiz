import type { Attempt } from "@/shared/attempts/attempt";

/** What the history says about an attempt. */
export interface AttemptSummary {
  /** "Exam" or "Practice quiz". */
  name: string;
  /** Which questions the visitor chose, e.g. "MCP, cli". Empty if the quiz was about everything. */
  chosen: string;
  /** Rounded down, as on the results. */
  percent: number;
  correct: number;
  total: number;
}

export function describeAttempt({
  mode,
  settings,
  answers,
}: Attempt): AttemptSummary {
  // An exam has no settings, and older attempts have no `tags` or `only`.
  const { topics = [], tags = [], only } = settings ?? {};
  const correct = answers.filter((answer) => answer.correct).length;
  return {
    name: mode === "exam" ? "Exam" : "Practice quiz",
    chosen: [
      ...(only === "missed" ? ["The ones I got wrong"] : []),
      ...topics.map((path) => path.at(-1)),
      ...tags,
    ].join(", "),
    percent: Math.floor((100 * correct) / answers.length),
    correct,
    total: answers.length,
  };
}
