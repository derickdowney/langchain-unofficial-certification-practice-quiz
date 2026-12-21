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

test("topics are in course order, without those that had no questions", () => {
  const topics = [["A"], ["A", "Z"], ["A", "Empty"], ["A", "B"]];
  const quiz = [
    answered(["A", "B"], true),
    answered(["A", "Z"], false),
    answered(["A", "B"], false),
  ];
  expect(scoreByTopic(quiz, topics)).toEqual([
    { topic: ["A", "Z"], correct: 0, total: 1 },
    { topic: ["A", "B"], correct: 1, total: 2 },
  ]);
});

test("topics with the same name in different courses stay apart", () => {
  const topics = [
    ["A", "Module 1"],
    ["B", "Module 1"],
  ];
  const quiz = topics.map((topic) => answered(topic, topic[0] === "A"));
  expect(scoreByTopic(quiz, topics)).toEqual([
    { topic: ["A", "Module 1"], correct: 1, total: 1 },
    { topic: ["B", "Module 1"], correct: 0, total: 1 },
  ]);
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
