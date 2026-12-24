import type { Attempt } from "@/shared/attempts/attempt";
import { percent } from "@/shared/grading";

/** What every page says about an attempt. */
export interface AttemptSummary {
  /** "Exam" or "Practice quiz". */
  name: string;
  /** Which questions the visitor chose, e.g. "MCP, cli". Empty if the quiz was about everything. */
  chosen: string;
  /** Both, e.g. "Practice quiz: MCP, cli". */
  title: string;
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
  const name = mode === "exam" ? "Exam" : "Practice quiz";
  const chosen = [
    ...(only === "missed" ? ["The ones I got wrong"] : []),
    ...topics.map((path) => path.at(-1)),
    ...tags,
  ].join(", ");
  const score = {
    correct: answers.filter((answer) => answer.correct).length,
    total: answers.length,
  };
  return {
    name,
    chosen,
    title: chosen ? `${name}: ${chosen}` : name,
    percent: percent(score),
    ...score,
  };
}
