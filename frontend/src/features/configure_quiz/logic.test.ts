import { describe, expect, test } from "vitest";
import {
  describeSettings,
  examQuestions,
  matchingQuestions,
  missedQuestions,
  practiceQuestions,
  shuffle,
  tagsInUse,
  tickOf,
  toggleTag,
  toggleTopic,
  topicTree,
} from "@/features/configure_quiz/logic";
import type { Attempt } from "@/shared/attempts/attempt";
import {
  BANK_FORMAT,
  type BankQuestion,
  type QuestionBank,
  type QuestionType,
} from "@/shared/question_bank/bank";
import {
  DEFAULT_SETTINGS,
  type PracticeSettings,
} from "@/shared/quiz_settings";

// A shuffle then moves the first item to the end.
const zero = () => 0;

function question(
  id: string,
  topic: string[],
  type: QuestionType = "single_choice",
): BankQuestion {
  const texts =
    type === "true_false" ? ["True", "False"] : ["a", "b", "c", "d"];
  return {
    id,
    revision_id: 1,
    type,
    section: "build",
    topic,
    prompt: id,
    choices: texts.map((text, i) => ({ id: i, text, correct: i === 0 })),
    tags: [],
  };
}

const T1 = ["A", "Module 1", "Topic 1"];
const S1 = ["A", "Module 1", "Topic 2", "Sub 1"];
const S2 = ["A", "Module 1", "Topic 2", "Sub 2"];
const T3 = ["A", "Module 10", "Topic 3"];
const T4 = ["B", "Module 1", "Topic 4"];

const bank: QuestionBank = {
  format: BANK_FORMAT,
  version: "a",
  topics: [
    ["A"],
    ["A", "Module 1"],
    T1,
    ["A", "Module 1", "Topic 2"],
    S1,
    S2,
    ["A", "Module 10"],
    T3,
    ["A", "Empty"],
    ["B"],
    ["B", "Module 1"],
    T4,
  ],
  questions: [
    question("q1", T1),
    question("q2", S1, "true_false"),
    question("q3", S2, "multiple_select"),
    question("q4", T3),
    question("q5", T4),
    question("q6", T1),
  ],
};

const ids = (questions: BankQuestion[]) => questions.map(({ id }) => id);
const matching = (...topics: string[][]) =>
  ids(matchingQuestions(bank.questions, { topics }));

test("shuffle moves the first item to the end when random gives 0", () => {
  expect(shuffle([1, 2, 3, 4], zero)).toEqual([2, 3, 4, 1]);
});

describe("matchingQuestions", () => {
  test("no topics means every question", () => {
    expect(matching()).toEqual(["q1", "q2", "q3", "q4", "q5", "q6"]);
    expect(ids(matchingQuestions(bank.questions, {}))).toHaveLength(6);
  });

  test("a topic includes everything below it, in the bank's order", () => {
    expect(matching(["A"])).toEqual(["q1", "q2", "q3", "q4", "q6"]);
    expect(matching(["A", "Module 1", "Topic 2"])).toEqual(["q2", "q3"]);
    expect(matching(S1)).toEqual(["q2"]);
  });

  test("overlapping topics give each question once", () => {
    expect(matching(["A", "Module 1"], ["A", "Module 1", "Topic 2"])).toEqual([
      "q1",
      "q2",
      "q3",
      "q6",
    ]);
  });

  test("names are compared one by one, within their course", () => {
    // Not Module 10, and not B's Module 1.
    expect(matching(["A", "Module 1"])).toEqual(["q1", "q2", "q3", "q6"]);
    expect(matching(["B", "Module 1"])).toEqual(["q5"]);
  });
});

describe("tags", () => {
  const tagged = (id: string, topic: string[], ...tags: string[]) => ({
    ...question(id, topic),
    tags,
  });
  const questions = [
    tagged("q1", T1, "mcp"),
    tagged("q2", T1, "mcp", "cli"),
    tagged("q3", T3, "skills"),
    tagged("q4", T3),
  ];
  const matching = (filters: Partial<PracticeSettings>) =>
    ids(matchingQuestions(questions, filters));

  test("a question needs at least one of the chosen tags", () => {
    expect(matching({ tags: ["mcp"] })).toEqual(["q1", "q2"]);
    expect(matching({ tags: ["cli", "skills"] })).toEqual(["q2", "q3"]);
    expect(matching({ tags: [] })).toEqual(["q1", "q2", "q3", "q4"]);
  });

  test("with topics as well, it must match both", () => {
    expect(matching({ topics: [T1], tags: ["cli", "skills"] })).toEqual(["q2"]);
    expect(matching({ topics: [T3], tags: ["cli"] })).toEqual([]);
  });

  test("only tags in use are offered, from A to Z, with their numbers", () => {
    expect(tagsInUse(questions)).toEqual([
      { tag: "cli", questionCount: 1 },
      { tag: "mcp", questionCount: 2 },
      { tag: "skills", questionCount: 1 },
    ]);
    expect(tagsInUse(bank.questions)).toEqual([]);
  });

  test("a click ticks a tag or unticks it, and they stay from A to Z", () => {
    const click = (chosen: string[], clicked: string) =>
      toggleTag(tagsInUse(questions), chosen, clicked);
    expect(click([], "skills")).toEqual(["skills"]);
    expect(click(["skills"], "cli")).toEqual(["cli", "skills"]);
    expect(click(["cli", "skills"], "cli")).toEqual(["skills"]);
    expect(click(["not-in-use"], "cli")).toEqual(["cli"]);
  });
});

describe("practiceQuestions", () => {
  test("shuffled", () => {
    expect(ids(practiceQuestions(bank, DEFAULT_SETTINGS, zero))).toEqual([
      "q2",
      "q3",
      "q4",
      "q5",
      "q6",
      "q1",
    ]);
  });

  test("by topic: course order, still shuffled within a topic", () => {
    const settings = { ...DEFAULT_SETTINGS, order: "by_topic" as const };
    expect(ids(practiceQuestions(bank, settings, zero))).toEqual([
      "q6",
      "q1",
      "q2",
      "q3",
      "q4",
      "q5",
    ]);
  });

  test("a set length is picked from the shuffled questions, then ordered", () => {
    const two = { ...DEFAULT_SETTINGS, length: 2 };
    expect(ids(practiceQuestions(bank, two, zero))).toEqual(["q2", "q3"]);

    // Shuffled: q2 q3 q4 q5 q6 q1. The first five, by topic:
    const five = { ...DEFAULT_SETTINGS, order: "by_topic" as const, length: 5 };
    expect(ids(practiceQuestions(bank, five, zero))).toEqual([
      "q6",
      "q2",
      "q3",
      "q4",
      "q5",
    ]);
  });

  test("a length beyond the matching questions gives them all", () => {
    const settings = { ...DEFAULT_SETTINGS, topics: [S1, S2], length: 99 };
    expect(ids(practiceQuestions(bank, settings, zero))).toEqual(["q3", "q2"]);
  });

  test("choices are shuffled, except true/false, and the bank isn't changed", () => {
    const before = structuredClone(bank);
    const questions = practiceQuestions(bank, DEFAULT_SETTINGS, zero);
    const choices = (id: string) =>
      questions.find((q) => q.id === id)?.choices.map(({ text }) => text);

    expect(choices("q1")).toEqual(["b", "c", "d", "a"]);
    expect(choices("q2")).toEqual(["True", "False"]);
    expect(bank).toEqual(before);
  });
});

describe("missedQuestions", () => {
  /** A finished quiz: whether each question was answered right. */
  const attempt = (answers: Record<string, boolean>) =>
    ({
      answers: Object.entries(answers).map(([question_id, correct]) => ({
        question_id,
        correct,
      })),
    }) as Attempt;
  const missed = (...newestFirst: Attempt[]) =>
    ids(missedQuestions(bank.questions, newestFirst));
  const wrong = attempt({ q2: false });
  const right = attempt({ q2: true });

  test("the ones answered wrong, in the bank's order", () => {
    expect(missed()).toEqual([]);
    expect(missed(attempt({ q5: false, q2: false, q1: true }))).toEqual([
      "q2",
      "q5",
    ]);
  });

  test("the newest answer to a question counts", () => {
    expect(missed(right, wrong)).toEqual([]);
    expect(missed(wrong, right)).toEqual(["q2"]);
    expect(missed(wrong, right, wrong)).toEqual(["q2"]);
  });

  test("a quiz without a question changes nothing about it", () => {
    expect(missed(attempt({ q1: true }), wrong)).toEqual(["q2"]);
  });

  test("a question that has left the bank isn't one of them", () => {
    expect(missed(attempt({ retired: false, q4: false }))).toEqual(["q4"]);
  });
});

describe("describeSettings", () => {
  const described = (changes: Partial<PracticeSettings>) =>
    describeSettings({ ...DEFAULT_SETTINGS, ...changes });

  test("nothing, for what a visitor starts with", () => {
    expect(described({})).toBe("");
  });

  test("one topic by its own name, several by how many", () => {
    expect(described({ topics: [S1] })).toBe("Sub 1");
    expect(described({ topics: [S1, T3, ["B"]] })).toBe("3 topics");
  });

  test("one tag by its name, several by how many, after the topics", () => {
    expect(described({ tags: ["mcp"] })).toBe("mcp");
    expect(described({ topics: [S1], tags: ["cli", "mcp"] })).toBe(
      "Sub 1, 2 tags",
    );
  });

  test("only the missed ones, before everything else", () => {
    expect(described({ only: "missed" })).toBe("the ones I got wrong");
    expect(described({ only: "missed", topics: [S1], length: 5 })).toBe(
      "the ones I got wrong, Sub 1, at most 5 questions",
    );
  });

  test("the order and the most questions", () => {
    expect(described({ order: "by_topic" })).toBe("in course order");
    expect(described({ length: 1 })).toBe("at most 1 question");
    expect(described({ topics: [S1], order: "by_topic", length: 20 })).toBe(
      "Sub 1, in course order, at most 20 questions",
    );
  });
});

describe("topicTree", () => {
  test("counts, in course order, without topics that have no questions", () => {
    const outline = (nodes: ReturnType<typeof topicTree>): unknown =>
      nodes.map((node) => [
        node.path.at(-1),
        node.questionCount,
        ...(node.children.length ? [outline(node.children)] : []),
      ]);
    expect(outline(topicTree(bank))).toEqual([
      [
        "A",
        5,
        [
          [
            "Module 1",
            4,
            [
              ["Topic 1", 2],
              [
                "Topic 2",
                2,
                [
                  ["Sub 1", 1],
                  ["Sub 2", 1],
                ],
              ],
            ],
          ],
          ["Module 10", 1, [["Topic 3", 1]]],
        ],
      ],
      ["B", 1, [["Module 1", 1, [["Topic 4", 1]]]]],
    ]);
    expect(topicTree(bank)[0].children[0].path).toEqual(["A", "Module 1"]);
  });
});

describe("tickOf", () => {
  test("ticked within a chosen topic, half ticked above one", () => {
    const chosen = [["A", "Module 1", "Topic 2"]];
    expect(tickOf(S1, chosen)).toBe("all");
    expect(tickOf(["A", "Module 1", "Topic 2"], chosen)).toBe("all");
    expect(tickOf(["A", "Module 1"], chosen)).toBe("some");
    expect(tickOf(["A"], chosen)).toBe("some");
    expect(tickOf(T1, chosen)).toBe("none");
    expect(tickOf(["B", "Module 1"], [["A", "Module 1"]])).toBe("none");
  });
});

describe("toggleTopic", () => {
  const tree = topicTree(bank);
  const click = (chosen: string[][], clicked: string[]) =>
    toggleTopic(tree, chosen, clicked);

  test("ticking a parent ticks its children", () => {
    const chosen = click([], ["A", "Module 1", "Topic 2"]);
    expect(chosen).toEqual([["A", "Module 1", "Topic 2"]]);
    expect(tickOf(S1, chosen)).toBe("all");
    expect(tickOf(S2, chosen)).toBe("all");
  });

  test("unticking one child half-ticks the parent, and keeps its siblings", () => {
    const chosen = click([["A", "Module 1", "Topic 2"]], S1);
    expect(chosen).toEqual([S2]);
    expect(tickOf(["A", "Module 1", "Topic 2"], chosen)).toBe("some");
  });

  test("unticking deep inside a ticked course keeps the rest of it", () => {
    expect(click([["A"]], T1)).toEqual([
      ["A", "Module 1", "Topic 2"],
      ["A", "Module 10"],
    ]);
  });

  test("ticking the last child ticks the parent, up to the course", () => {
    let chosen = click([T1, S1], S2);
    expect(chosen).toEqual([["A", "Module 1"]]);
    chosen = click(chosen, T3);
    expect(chosen).toEqual([["A"]]);
  });

  test("a half-ticked topic becomes ticked", () => {
    expect(click([S1], ["A"])).toEqual([["A"]]);
  });

  test("the same name in another course is another topic", () => {
    expect(click([], ["A", "Module 1"])).toEqual([["A", "Module 1"]]);
    // B has only one module, so its module stands for the whole course.
    expect(click([["A", "Module 1"]], ["B", "Module 1"])).toEqual([
      ["A", "Module 1"],
      ["B"],
    ]);
  });

  test("topics that aren't in the tree are dropped", () => {
    expect(click([["A", "Empty"]], T4)).toEqual([["B"]]);
  });
});

describe("examQuestions", () => {
  const sections = ["monitor", "build", "test", "deploy", "build"] as const;
  const exam: QuestionBank = {
    ...bank,
    questions: sections.map((section, i) => ({
      ...question(`${section}-${i}`, T1, i === 2 ? "true_false" : undefined),
      section,
    })),
  };

  test("every question once, section by section, shuffled within each", () => {
    // Shuffled: build-1 test-2 deploy-3 build-4 monitor-0.
    expect(ids(examQuestions(exam, zero))).toEqual([
      "build-1",
      "build-4",
      "test-2",
      "deploy-3",
      "monitor-0",
    ]);
  });

  test("choices are shuffled, except true/false, and the bank isn't changed", () => {
    const before = structuredClone(exam);
    const questions = examQuestions(exam, zero);
    const texts = (id: string) =>
      questions.find((q) => q.id === id)?.choices.map(({ text }) => text);

    expect(texts("build-1")).toEqual(["b", "c", "d", "a"]);
    expect(texts("test-2")).toEqual(["True", "False"]);
    expect(exam).toEqual(before);
  });
});
