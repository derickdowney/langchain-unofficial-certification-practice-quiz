import { expect, test } from "vitest";
import type { Attempt } from "@/shared/attempts/attempt";
import { describeAttempt } from "@/shared/attempts/describe";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";

/** An attempt with one answer for each entry: whether it was right. */
function attempt(
  settings: Attempt["settings"],
  answers: boolean[] = [true],
): Attempt {
  return {
    id: "a",
    mode: settings ? "practice" : "exam",
    settings,
    bank_version: "a",
    started_at: "2026-12-16T21:43:42.000Z",
    finished_at: "2026-12-16T21:50:00.000Z",
    answers: answers.map((correct) => ({
      question_id: "q",
      revision_id: 1,
      selected: [0],
      correct,
    })),
  };
}

test("the score is rounded down, as on the results", () => {
  const answers = [true, true, false];
  expect(describeAttempt(attempt(null, answers))).toEqual({
    name: "Exam",
    chosen: "",
    title: "Exam",
    percent: 66,
    correct: 2,
    total: 3,
  });
});

test("a practice quiz says which questions it was about", () => {
  const topics = [["Course", "Module 1", "MCP"], ["Course B"]];
  const older = { topics, order: "shuffled" as const, length: null };
  const chosen = [
    DEFAULT_SETTINGS,
    { ...DEFAULT_SETTINGS, topics, tags: ["cli", "models"] },
    { ...DEFAULT_SETTINGS, only: "missed" as const },
    { ...DEFAULT_SETTINGS, only: "missed" as const, topics },
    older, // From before the other choices.
  ].map((settings) => describeAttempt(attempt(settings)));

  expect(chosen.map(({ name }) => name)).toEqual(
    Array(5).fill("Practice quiz"),
  );
  expect(chosen.map((summary) => summary.chosen)).toEqual([
    "",
    "MCP, Course B, cli, models",
    "The ones I got wrong",
    "The ones I got wrong, MCP, Course B",
    "MCP, Course B",
  ]);
  expect(chosen.slice(0, 2).map(({ title }) => title)).toEqual([
    "Practice quiz",
    "Practice quiz: MCP, Course B, cli, models",
  ]);
});
