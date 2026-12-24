import { expect, test } from "vitest";
import {
  onlyWrong,
  resultsByTopic,
  score,
  topicsWithQuestions,
  type AnsweredQuestion,
  type TopicResult,
} from "@/features/review_results/logic";

function answered(topic: string[], right: boolean): AnsweredQuestion {
  return {
    question: {
      id: "q",
      revision_id: 1,
      type: "true_false",
      section: "build",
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

/** One line for each topic, with an indent for its level: its score, and the numbers of its questions. */
function linesOf(results: readonly TopicResult[], indent = ""): string[] {
  return results.flatMap(({ name, correct, total, questions, subtopics }) => [
    [`${indent}${name} ${correct}/${total}`]
      .concat(questions.map(({ number }) => `#${number}`))
      .join(" "),
    ...linesOf(subtopics, `${indent}  `),
  ]);
}

const TOPICS = [
  ["A"],
  ["A", "Z"],
  ["A", "Empty"],
  ["A", "B"],
  ["A", "B", "D"],
  ["A", "B", "C"],
  ["Empty"],
  ["E"],
];

test("topics are nested in course order, with their questions in quiz order, and without the empty ones", () => {
  const quiz = [
    answered(["A", "B", "C"], true),
    answered(["A", "Z"], false),
    answered(["A", "B", "D"], true),
    answered(["E"], true),
    answered(["A", "B", "C"], false),
  ];
  expect(linesOf(resultsByTopic(quiz, TOPICS))).toEqual([
    "A 2/4",
    "  Z 0/1 #2",
    "  B 2/3",
    "    D 1/1 #3",
    "    C 1/2 #1 #5",
    "E 1/1 #4",
  ]);
  expect(resultsByTopic([], TOPICS)).toEqual([]);
});

test("a topic that holds the whole quiz isn't there, unless the questions are right in it", () => {
  const c = answered(["A", "B", "C"], true);
  const d = answered(["A", "B", "D"], false);
  expect(linesOf(resultsByTopic([c, d], TOPICS))).toEqual([
    "D 0/1 #2",
    "C 1/1 #1",
  ]);
  expect(linesOf(resultsByTopic([c, c], TOPICS))).toEqual(["C 2/2 #1 #2"]);
});

test("topics with the same name in different courses stay apart", () => {
  const topics = [["A"], ["A", "Module 1"], ["B"], ["B", "Module 1"]];
  const quiz = [
    answered(["A", "Module 1"], true),
    answered(["B", "Module 1"], false),
  ];
  const results = resultsByTopic(quiz, topics);
  expect(linesOf(results)).toEqual([
    "A 1/1",
    "  Module 1 1/1 #1",
    "B 0/1",
    "  Module 1 0/1 #2",
  ]);
  const [a, b] = results.map(({ subtopics }) => subtopics[0].id);
  expect(a).not.toBe(b);
});

test("in the history, topics that have left the course come last", () => {
  const topics = [["A"], ["A", "Module 1"], ["A", "Module 1", "Kept"]];
  const quiz = [
    answered(["Gone", "Module 1"], true),
    answered(["A", "Module 1", "Renamed"], false),
    answered(["A", "Module 1", "Kept"], true),
  ];
  expect(linesOf(resultsByTopic(quiz, topics))).toEqual([
    "A 1/2",
    "  Module 1 1/2",
    "    Kept 1/1 #3",
    "    Renamed 0/1 #2",
    "Gone 1/1",
    "  Module 1 1/1 #1",
  ]);
  // While the bank is loading, there is no order to follow.
  expect(resultsByTopic(quiz, []).map(({ name }) => name)).toEqual([
    "Gone",
    "A",
  ]);
});

test("only the wrong answers: without the topics that had none, and with the same scores and numbers", () => {
  const quiz = [
    answered(["A", "B", "C"], true),
    answered(["A", "B", "C"], false),
    answered(["A", "B", "D"], true),
    answered(["E"], true),
  ];
  expect(linesOf(onlyWrong(resultsByTopic(quiz, TOPICS)))).toEqual([
    "A 2/3",
    "  B 2/3",
    "    C 1/2 #2",
  ]);
});

test("the topics with questions, one after the other, without those above them", () => {
  const quiz = [
    answered(["E"], true),
    answered(["A", "B", "C"], true),
    answered(["A", "Z"], false),
    answered(["A", "B", "D"], true),
    answered(["A", "B", "C"], false),
  ];
  const topics = topicsWithQuestions(resultsByTopic(quiz, TOPICS));
  expect(
    topics.map(({ name, correct, total }) => `${name} ${correct}/${total}`),
  ).toEqual(["Z 0/1", "D 1/1", "C 1/2", "E 1/1"]);
});
