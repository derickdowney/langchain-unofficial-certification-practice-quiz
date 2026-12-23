import { expect, test } from "vitest";
import {
  percent,
  score,
  scoreBySection,
  scoreByTopic,
  type AnsweredQuestion,
} from "@/features/review_results/logic";
import type { ExamSection } from "@/shared/question_bank/bank";

function answered(
  topic: string[],
  right: boolean,
  section: ExamSection = "build",
): AnsweredQuestion {
  return {
    question: {
      id: "q",
      revision_id: 1,
      type: "true_false",
      section,
      topic,
      prompt: "True?",
      choices: [
        { id: 0, text: "True", correct: true },
        { id: 1, text: "False", correct: false },
      ],
      tags: [],
    },
    selected: [right ? 0 : 1],
  };
}

test("the overall score counts the right answers", () => {
  const quiz = [answered(["A"], true), answered(["A"], false)];
  expect(score(quiz)).toEqual({ correct: 1, total: 2 });
  expect(score([])).toEqual({ correct: 0, total: 0 });
});

test.each([
  [8, 10, 80],
  [199, 200, 99],
  [200, 200, 100],
  [0, 0, 0],
])("%i of %i is %i%%", (correct, total, expected) => {
  expect(percent({ correct, total })).toBe(expected);
});

test("topics are nested in course order, without those that had no questions", () => {
  const topics = [
    ["A"],
    ["A", "Z"],
    ["A", "Empty"],
    ["A", "B"],
    ["A", "B", "D"],
    ["A", "B", "C"],
    ["Empty"],
  ];
  const quiz = [
    answered(["A", "B", "C"], true),
    answered(["A", "Z"], false),
    answered(["A", "B", "D"], true),
    answered(["A", "B", "C"], false),
  ];
  const c = { name: "C", correct: 1, total: 2, subtopics: [] };
  const d = { name: "D", correct: 1, total: 1, subtopics: [] };
  const b = { name: "B", correct: 2, total: 3, subtopics: [d, c] };
  const z = { name: "Z", correct: 0, total: 1, subtopics: [] };
  expect(scoreByTopic(quiz, topics)).toEqual([
    { name: "A", correct: 2, total: 4, subtopics: [z, b] },
  ]);
  expect(scoreByTopic([], topics)).toEqual([]);
});

test("topics with the same name in different courses stay apart", () => {
  const topics = [["A"], ["A", "Module 1"], ["B"], ["B", "Module 1"]];
  const quiz = [
    answered(["A", "Module 1"], true),
    answered(["B", "Module 1"], false),
  ];
  const right = { correct: 1, total: 1 };
  const wrong = { correct: 0, total: 1 };
  expect(scoreByTopic(quiz, topics)).toEqual([
    {
      name: "A",
      ...right,
      subtopics: [{ name: "Module 1", ...right, subtopics: [] }],
    },
    {
      name: "B",
      ...wrong,
      subtopics: [{ name: "Module 1", ...wrong, subtopics: [] }],
    },
  ]);
});

test("in the history, topics that have left the course come last", () => {
  const topics = [["A"], ["A", "Module 1"], ["A", "Module 1", "Kept"]];
  const quiz = [
    answered(["Gone", "Module 1"], true),
    answered(["A", "Module 1", "Renamed"], false),
    answered(["A", "Module 1", "Kept"], true),
  ];
  const right = { correct: 1, total: 1, subtopics: [] };
  const wrong = { correct: 0, total: 1, subtopics: [] };
  const module1 = {
    name: "Module 1",
    correct: 1,
    total: 2,
    subtopics: [
      { name: "Kept", ...right },
      { name: "Renamed", ...wrong },
    ],
  };
  const courses = [
    { name: "A", correct: 1, total: 2, subtopics: [module1] },
    { name: "Gone", ...right, subtopics: [{ name: "Module 1", ...right }] },
  ];
  expect(scoreByTopic(quiz, topics)).toEqual(courses);
  // While the bank is loading, there is no order to follow.
  expect(scoreByTopic(quiz, []).map(({ name }) => name)).toEqual(["Gone", "A"]);
});

test("sections are in the exam's order, without those that had no questions", () => {
  const quiz = [
    answered(["A"], true, "monitor"),
    answered(["A"], false, "deploy"),
    answered(["A"], true, "build"),
    answered(["A"], true, "deploy"),
    answered(["A"], true, "deploy"),
  ];
  expect(scoreBySection(quiz)).toEqual([
    { name: "Build", correct: 1, total: 1 },
    { name: "Deploy", correct: 2, total: 3 },
    { name: "Monitor", correct: 1, total: 1 },
  ]);
  expect(scoreBySection([])).toEqual([]);
});
