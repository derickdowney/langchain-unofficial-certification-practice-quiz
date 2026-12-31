import { describe, expect, test } from "vitest";
import {
  flatten,
  KINDS,
  knownOverTime,
  onlyKind,
  progressByTopic,
  questionsIn,
  quizzesAbout,
  type TopicProgress,
} from "@/features/view_progress/logic";
import { bankWith } from "@/features/view_progress/test-helpers";
import type { Attempt } from "@/shared/attempts/attempt";
import type { BankQuestion } from "@/shared/question_bank/bank";

/** A quiz that asked these questions, and whether each answer was right. */
function quiz(answers: Record<string, boolean>): Attempt {
  return {
    answers: Object.entries(answers).map(([question_id, correct]) => ({
      question_id,
      correct,
    })),
  } as Attempt;
}

/** `ids` are the questions of the bank, and the first of the quizzes is the oldest. */
function stepsAfter(ids: string[], ...quizzes: Attempt[]) {
  const questions = ids.map((id) => ({ id })) as BankQuestion[];
  return knownOverTime(questions, quizzes.toReversed());
}

/** How many questions of each step are known, missed and not asked yet, e.g. "2 + 1 + 0". */
const numbers = (...args: Parameters<typeof stepsAfter>) =>
  stepsAfter(...args).map(
    ({ known, missed, unasked }) => `${known} + ${missed} + ${unasked}`,
  );

test("only the latest answer to a question counts, whether it got better or worse", () => {
  const quizzes = [
    quiz({ a: false, b: true }),
    quiz({ a: true }),
    quiz({ b: false }),
    quiz({ b: false, c: true }),
  ];
  expect(numbers(["a", "b", "c"], ...quizzes)).toEqual([
    "0 + 0 + 3",
    "1 + 1 + 1",
    "2 + 0 + 1",
    "1 + 1 + 1",
    "2 + 1 + 0",
  ]);
});

test("each step has its quiz, from before the first one to the latest", () => {
  const [first, second] = [quiz({ a: true }), quiz({ a: false })];

  const steps = stepsAfter(["a"], first, second);

  expect(steps.map(({ attempt }) => attempt)).toEqual([null, first, second]);
  expect(steps[1].attempt).toBe(first);
  expect(numbers(["a"], first)).toEqual(["0 + 0 + 1", "1 + 0 + 0"]);
  expect(numbers(["a"])).toEqual(["0 + 0 + 1"]);
});

test("a question that the bank no longer has never counts, and a new one only once it's asked", () => {
  const quizzes = [
    quiz({ a: true, retired: true }),
    quiz({ retired: false }),
    quiz({ new: true }),
  ];
  expect(numbers(["a", "new"], ...quizzes)).toEqual([
    "0 + 0 + 2",
    "1 + 0 + 1",
    "1 + 0 + 1",
    "2 + 0 + 0",
  ]);
});

/** One quiz for each column, the newest first: "✗✓" was wrong in the first quiz, and right in the second. */
function quizzesWith(answers: Record<string, string>): Attempt[] {
  const count = Math.max(...Object.values(answers).map((all) => all.length));
  return Array.from({ length: count }, (_, column) =>
    quiz(
      Object.fromEntries(
        Object.entries(answers)
          .filter(([, all]) => "✓✗".includes(all[column] ?? " "))
          .map(([id, all]) => [id, all[column] === "✓"]),
      ),
    ),
  ).toReversed();
}

test.each([
  ["", "Not asked yet"],
  ["✓", "Always right"],
  ["✓✓", "Always right"],
  ["✗", "Never right yet"],
  ["✗✗", "Never right yet"],
  ["✗✓", "Improved"],
  ["✗✗✓✓", "Improved"],
  ["✓✗✓", "Improved"],
  ["✓✗", "Slipped back"],
  ["✗✓✗", "Slipped back"],
])('a question with the answers "%s" is "%s"', (answers, kind) => {
  const bank = bankWith(["Course"], { a: "Course" });
  const attempts = quizzesWith({ a: answers });

  const [progress] = questionsIn(progressByTopic(bank, attempts));

  expect(progress.kind).toBe(kind);
  expect(
    progress.answers.map(({ correct }) => (correct ? "✓" : "✗")).join(""),
  ).toBe(answers);
  expect(progress.answers.map(({ attempt }) => attempt)).toEqual(
    attempts.toReversed(), // The oldest first.
  );
});

describe("with a whole course", () => {
  const bank = bankWith(
    [
      "Course",
      "Course > Build",
      "Course > Build > Context",
      "Course > Build > Tools",
      "Course > Build > Tools > MCP",
      "Course > Build > Tools > Skills",
      "Course > Run",
      "Course > Run > Sandboxes",
      "Course > Run > Tools", // The same name as in the other module.
      "Course > Later", // Has no questions yet.
    ],
    {
      context1: "Course > Build > Context",
      skills1: "Course > Build > Tools > Skills",
      context2: "Course > Build > Context",
      mcp1: "Course > Build > Tools > MCP",
      mcp2: "Course > Build > Tools > MCP",
      sandboxes1: "Course > Run > Sandboxes",
      tools1: "Course > Run > Tools",
    },
  );
  const attempts = quizzesWith({
    context1: "✗✓ ",
    context2: "✓ ✗",
    skills1: " ✗✗",
    mcp1: "✓",
    retired: "✓✓✓",
  });
  const topics = progressByTopic(bank, attempts);

  /** Each topic with its numbers, and the questions right in it. */
  const lines = (topics: readonly TopicProgress[]) =>
    flatten(topics).map(
      ({ topic: { name, known, missed, total, questions }, depth }) =>
        `${"  ".repeat(depth)}${[`${name}: ${known} + ${missed} of ${total}`, ...questions.map(({ question }) => question.id)].join(", ")}`,
    );

  test("the topics are nested, without the course itself and the ones without questions", () => {
    expect(lines(topics)).toEqual([
      "Build: 2 + 2 of 5",
      "  Context: 1 + 1 of 2, context1, context2",
      "  Tools: 1 + 1 of 3",
      "    MCP: 1 + 0 of 2, mcp1, mcp2",
      "    Skills: 0 + 1 of 1, skills1",
      "Run: 0 + 0 of 2",
      "  Sandboxes: 0 + 0 of 1, sandboxes1",
      "  Tools: 0 + 0 of 1, tools1",
    ]);
    const ids = flatten(topics).map(({ topic }) => topic.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("a kind leaves only its questions and their topics, and the numbers stay", () => {
    expect(lines(onlyKind(topics, "Slipped back"))).toEqual([
      "Build: 2 + 2 of 5",
      "  Context: 1 + 1 of 2, context2",
    ]);
    expect(lines(onlyKind(topics, "Not asked yet"))).toEqual([
      "Build: 2 + 2 of 5",
      "  Tools: 1 + 1 of 3",
      "    MCP: 1 + 0 of 2, mcp2",
      "Run: 0 + 0 of 2",
      "  Sandboxes: 0 + 0 of 1, sandboxes1",
      "  Tools: 0 + 0 of 1, tools1",
    ]);
  });

  test("in each topic, the kinds add up to the numbers after its latest quiz", () => {
    const every = {
      questions: [],
      subtopics: topics,
    } as Partial<TopicProgress>;
    const all = [
      every as TopicProgress,
      ...flatten(topics).map((t) => t.topic),
    ];
    for (const topic of all) {
      const inside = questionsIn([topic]);
      const questions = inside.map(({ question }) => question);
      const steps = knownOverTime(questions, quizzesAbout(questions, attempts));
      const counts = KINDS.map(
        (kind) => inside.filter((question) => question.kind === kind).length,
      );
      const [improved, alwaysRight, slippedBack, neverRight, unasked] = counts;
      expect(steps.at(-1)).toMatchObject({
        known: improved + alwaysRight,
        missed: slippedBack + neverRight,
        unasked,
      });
      if (topic !== every) {
        const { known, missed, total } = topic;
        expect(steps.at(-1)).toMatchObject({ known, missed });
        expect(inside).toHaveLength(total);
      }
    }
    expect(all).toHaveLength(9);
  });

  test("the quizzes about a topic have only its questions, and the others are left out", () => {
    const [context, mcp, sandboxes] = ["Context", "MCP", "Sandboxes"].map(
      (name) =>
        flatten(topics)
          .find(({ topic }) => topic.name === name)!
          .topic.questions.map(({ question }) => question),
    );
    const about = (questions: BankQuestion[]) =>
      quizzesAbout(questions, attempts).map(({ answers }) =>
        answers.map((answer) => answer.question_id),
      );
    expect(about(context)).toEqual([
      ["context2"],
      ["context1"],
      ["context1", "context2"],
    ]);
    expect(about(mcp)).toEqual([["mcp1"]]);
    expect(about(sandboxes)).toEqual([]);
    expect(attempts[2].answers).toHaveLength(4); // The quiz itself stays as it is.
  });
});

test("a single topic stays, although it holds every question", () => {
  const bank = bankWith(["Course", "Course > MCP"], { a: "Course > MCP" });
  const [mcp, ...others] = progressByTopic(bank, []);
  expect(mcp).toMatchObject({ name: "MCP", known: 0, missed: 0, total: 1 });
  expect(others).toEqual([]);
});
