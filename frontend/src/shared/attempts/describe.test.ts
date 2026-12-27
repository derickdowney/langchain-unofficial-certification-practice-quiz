import { expect, test } from "vitest";
import type { Attempt } from "@/shared/attempts/attempt";
import { describeAttempt } from "@/shared/attempts/describe";
import { DEFAULT_SETTINGS, type QuizMode } from "@/shared/quiz_settings";

/** An attempt with one answer for each entry: whether it was right. */
function attempt(
  mode: QuizMode,
  settings: Attempt["settings"],
  answers: boolean[] = [true],
): Attempt {
  return {
    id: "a",
    mode,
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
  const quiz = attempt("practice", DEFAULT_SETTINGS, [true, true, false]);
  expect(describeAttempt(quiz)).toEqual({
    title: "Practice quiz",
    shortTitle: "Practice quiz",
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
  ].map((settings) => describeAttempt(attempt("practice", settings)));

  expect(chosen.map(({ title }) => title)).toEqual([
    "Practice quiz",
    "Practice quiz: MCP, Course B, cli, models",
    "Practice quiz: The ones I got wrong",
    "Practice quiz: The ones I got wrong, MCP, Course B",
    "Practice quiz: MCP, Course B",
  ]);
  expect(chosen.map(({ shortTitle }) => shortTitle)).toEqual([
    "Practice quiz",
    "MCP, Course B, cli, models",
    "The ones I got wrong",
    "The ones I got wrong, MCP, Course B",
    "MCP, Course B",
  ]);
});

test("an exam always says that it was one", () => {
  const topics = [["Course", "Module 1", "MCP"], ["Course B"]];
  const exams = [
    { ...DEFAULT_SETTINGS, topics },
    DEFAULT_SETTINGS,
    null, // From before visitors could choose the topics.
  ].map((settings) => describeAttempt(attempt("exam", settings)));

  const names = ["Exam: MCP, Course B", "Exam: all topics", "Exam: all topics"];
  expect(exams.map(({ title }) => title)).toEqual(names);
  expect(exams.map(({ shortTitle }) => shortTitle)).toEqual(names);
});
