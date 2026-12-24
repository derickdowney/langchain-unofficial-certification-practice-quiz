import type { Attempt } from "@/shared/attempts/attempt";
import { percent } from "@/shared/grading";

/** What every page says about an attempt. */
export interface AttemptSummary {
  /** E.g. "Practice quiz: MCP, cli", "Exam: MCP" or "Nightmare Mode". */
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
  const chosen = [
    ...(only === "missed" ? ["The ones I got wrong"] : []),
    ...topics.map((path) => path.at(-1)),
    ...tags,
  ].join(", ");
  const exam = settings && topics.length === 0 ? "Nightmare Mode" : "Exam";
  const name = mode === "exam" ? exam : "Practice quiz";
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
