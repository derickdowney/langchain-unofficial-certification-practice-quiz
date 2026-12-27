import type { Attempt } from "@/shared/attempts/attempt";
import { percent } from "@/shared/grading";

/** What every page says about an attempt. */
export interface AttemptSummary {
  /** E.g. "Practice quiz: MCP, cli", "Exam: MCP" or "Exam: all topics". */
  title: string;
  /** For a list, where most rows would start with "Practice quiz": without that, if anything was chosen. */
  shortTitle: string;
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
  // Older exams have no settings, and older practice quizzes no `tags` or `only`.
  const { topics = [], tags = [], only } = settings ?? {};
  const names = [
    ...(only === "missed" ? ["The ones I got wrong"] : []),
    ...topics.map((path) => path.at(-1)),
    ...tags,
  ];
  // No topic means every topic. An exam says so, because its topics are all there is to choose.
  const chosen =
    mode === "exam" && names.length === 0 ? "all topics" : names.join(", ");
  const name = mode === "exam" ? "Exam" : "Practice quiz";
  const title = chosen ? `${name}: ${chosen}` : name;
  const score = {
    correct: answers.filter((answer) => answer.correct).length,
    total: answers.length,
  };
  return {
    title,
    shortTitle: mode === "practice" && chosen ? chosen : title,
    percent: percent(score),
    ...score,
  };
}
