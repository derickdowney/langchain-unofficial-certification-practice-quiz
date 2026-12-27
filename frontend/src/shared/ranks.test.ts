import { describe, expect, test } from "vitest";
import type { Attempt } from "@/shared/attempts/attempt";
import {
  BANK_FORMAT,
  type BankQuestion,
  type QuestionBank,
} from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";
import { bestExams, hasEveryStar, rankOf } from "@/shared/ranks";

test.each([
  [0, "red"],
  [79, "red"],
  [80, "yellow"],
  [89, "yellow"],
  [90, "green"],
  [99, "green"],
  [100, "gold"],
])("%i%% is %s", (percentage, rank) => {
  expect(rankOf(percentage)).toBe(rank);
});

const MCP = ["Course", "Tools", "MCP"];
const SKILLS = ["Course", "Tools", "Skills"];
const SERVER = ["Course", "Server"];

/** A bank whose questions have these IDs, by topic. */
function bankWith(
  ...topics: [topic: string[], ids: readonly string[]][]
): QuestionBank {
  return {
    format: BANK_FORMAT,
    version: "a",
    topics: [["Course"], ["Course", "Tools"], MCP, SKILLS, SERVER, ["Empty"]],
    questions: topics.flatMap(([topic, ids]) =>
      ids.map((id): BankQuestion => ({
        id,
        revision_id: 1,
        type: "true_false",
        section: "build",
        topic,
        prompt: id,
        choices: [],
        tags: [],
      })),
    ),
  };
}

/** `count` IDs, such as mcp1, mcp2 and so on. */
const ids = (name: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${name}${i + 1}`);

const bank = bankWith(
  [SERVER, ids("server", 2)],
  [MCP, ids("mcp", 4)],
  [SKILLS, ids("skills", 6)],
);

/** The ID of every question in there. */
const everything = bank.questions.map(({ id }) => id);

/** An exam of some topics, with these answers. */
function exam(
  right: readonly string[],
  wrong: readonly string[] = [],
  changes: Partial<Attempt> = {},
): Attempt {
  return {
    id: "quiz-1",
    mode: "exam",
    settings: { ...DEFAULT_SETTINGS, topics: [MCP] },
    bank_version: "a",
    started_at: "2026-12-16T21:43:42.000Z",
    finished_at: "2026-12-16T21:50:00.000Z",
    answers: [
      ...right.map((id) => ({ id, correct: true })),
      ...wrong.map((id) => ({ id, correct: false })),
    ].map(({ id, correct }) => ({
      question_id: id,
      revision_id: 1,
      selected: [],
      correct,
    })),
    ...changes,
  };
}

/** The best exam of each topic, by its name. */
const bestOf = (attempts: Attempt[], questions = bank) =>
  Object.fromEntries(
    bestExams(questions, attempts).topics.map(({ path, best }) => [
      path.at(-1),
      best,
    ]),
  );

describe("bestExams", () => {
  test("has the topics with questions in them or below them, in course order, and no exam at first", () => {
    expect(bestExams(bank, [])).toEqual({
      topics: [
        { path: ["Course"], best: null },
        { path: ["Course", "Tools"], best: null },
        { path: MCP, best: null },
        { path: SKILLS, best: null },
        { path: SERVER, best: null },
      ],
      stars: 0,
    });
  });

  test("an exam of several topics counts for each, by its score in that topic alone", () => {
    const attempt = exam(
      [...ids("mcp", 3), ...ids("skills", 6)],
      ["mcp4", "server1", "server2"],
    );
    expect(bestOf([attempt])).toMatchObject({
      MCP: 75,
      Skills: 100,
      Server: 0,
    });
    expect(bestExams(bank, [attempt]).stars).toBe(1);
  });

  test("the best one counts, wherever it is in the history", () => {
    const best = exam(["mcp1", "mcp2", "mcp3"], ["mcp4"]);
    const worse = exam(["mcp1"], ["mcp2", "mcp3", "mcp4"]);
    for (const attempts of [
      [best, worse],
      [worse, best],
      [worse, best, worse],
    ]) {
      expect(bestOf(attempts).MCP).toBe(75);
    }
  });

  test("a gold star needs every answer right in the same exam", () => {
    const attempts = [
      exam(["mcp1", "mcp2"], ["mcp3", "mcp4"]),
      exam(["mcp3", "mcp4"], ["mcp1", "mcp2"]),
    ];
    expect(bestOf(attempts).MCP).toBe(50);
    expect(bestExams(bank, attempts).stars).toBe(0);

    const large = bankWith([MCP, ids("mcp", 200)]);
    const almost = exam(ids("mcp", 199), ["mcp200"]);
    expect(bestOf([almost], large).MCP).toBe(99);
    expect(bestExams(large, [almost]).stars).toBe(0);
  });

  test("the score is rounded down", () => {
    const attempt = exam(ids("skills", 5), ["skills6"]); // 83.3%
    expect(bestOf([attempt]).Skills).toBe(83);
  });

  test("a practice quiz doesn't count", () => {
    const attempt = exam(everything, [], {
      mode: "practice",
      settings: DEFAULT_SETTINGS,
    });
    expect(bestExams(bank, [attempt])).toEqual(bestExams(bank, []));
  });

  test("an exam from before there were exam topics counts", () => {
    const attempt = exam(everything, [], { settings: null });
    expect(bestExams(bank, [attempt]).stars).toBe(5);
  });

  test("an exam counts from half of the topic's questions on", () => {
    expect(bestOf([exam(["mcp1"])]).MCP).toBeNull();
    expect(bestOf([exam(["mcp1", "mcp2"])]).MCP).toBe(100);
    // Of 5, 2 are too few.
    const five = bankWith([MCP, ids("mcp", 5)]);
    expect(bestOf([exam(ids("mcp", 2))], five).MCP).toBeNull();
    expect(bestOf([exam(ids("mcp", 3))], five).MCP).toBe(100);
  });

  test("the questions count where they are now", () => {
    // Of the MCP questions back then, one is gone, one has moved, and there are two new ones.
    const attempt = exam(["mcp1", "mcp2", "mcp3"], ["old"]);
    const now = bankWith(
      [MCP, ["mcp1", "mcp2", "new1", "new2"]],
      [SKILLS, ["mcp3", ...ids("skills", 6)]],
    );
    expect(bestOf([attempt], now)).toMatchObject({
      MCP: 100,
      Skills: null, // Not a star for a single answer.
    });
  });
});

describe("a topic with subtopics", () => {
  const [mcp, skills, server] = [
    exam(ids("mcp", 4)),
    exam(ids("skills", 6)),
    exam(ids("server", 2)),
  ];

  test("has a gold star once each of them has one, no matter in how many exams", () => {
    expect(bestOf([mcp])).toEqual({
      Course: null,
      Tools: null,
      MCP: 100,
      Skills: null,
      Server: null,
    });
    expect(bestOf([mcp, skills])).toMatchObject({ Course: null, Tools: 100 });
    expect(bestOf([mcp, skills, server])).toMatchObject({
      Course: 100,
      Tools: 100,
    });
    expect(bestOf([exam(everything)])).toEqual(
      bestOf([mcp, skills, server]), // All of them at once.
    );
  });

  test("shows nothing before that, however good the exams were", () => {
    // It asked every question, and a single answer was wrong.
    const almost = exam(
      everything.filter((id) => id !== "mcp1"),
      ["mcp1"],
    );
    expect(bestOf([almost, skills, server])).toMatchObject({
      Course: null,
      Tools: null,
      MCP: 75,
    });
  });

  test("doesn't wait for a subtopic without questions", () => {
    const onlyMcp = bankWith([MCP, ids("mcp", 4)]);
    expect(bestExams(onlyMcp, [mcp])).toEqual({
      topics: [
        { path: ["Course"], best: 100 },
        { path: ["Course", "Tools"], best: 100 },
        { path: MCP, best: 100 },
      ],
      stars: 3,
    });
  });

  test("counts as one of the stars, and all of them win the minigame", () => {
    const of = (...attempts: Attempt[]) => bestExams(bank, attempts);
    expect(of(mcp).stars).toBe(1);
    expect(of(mcp, skills).stars).toBe(3);
    expect(hasEveryStar(of(mcp, skills))).toBe(false);
    expect(of(mcp, skills, server).stars).toBe(5);
    expect(hasEveryStar(of(mcp, skills, server))).toBe(true);
  });
});
