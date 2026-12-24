import { describe, expect, test } from "vitest";
import type { Attempt } from "@/shared/attempts/attempt";
import {
  BANK_FORMAT,
  type BankQuestion,
  type QuestionBank,
} from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";
import { bestExams, rankOf } from "@/shared/ranks";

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

/** The best exam of each topic by its name, in the order given. */
const bestOf = (attempts: Attempt[], questions = bank) =>
  bestExams(questions, attempts).topics.map(({ path, best }) => [
    path.at(-1),
    best,
  ]);

describe("bestExams", () => {
  test("has the topics with questions, in course order, and none for them at first", () => {
    expect(bestExams(bank, [])).toEqual({
      topics: [
        { path: MCP, best: null },
        { path: SKILLS, best: null },
        { path: SERVER, best: null },
      ],
      stars: 0,
      nightmare: null,
    });
  });

  test("an exam of several topics counts for each, by its score in that topic alone", () => {
    const attempt = exam(
      [...ids("mcp", 3), ...ids("skills", 6)],
      ["mcp4", "server1", "server2"],
    );
    expect(bestOf([attempt])).toEqual([
      ["MCP", 75],
      ["Skills", 100],
      ["Server", 0],
    ]);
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
      expect(bestOf(attempts)[0]).toEqual(["MCP", 75]);
    }
  });

  test("a gold star needs every answer right in the same exam", () => {
    const attempts = [
      exam(["mcp1", "mcp2"], ["mcp3", "mcp4"]),
      exam(["mcp3", "mcp4"], ["mcp1", "mcp2"]),
    ];
    expect(bestOf(attempts)[0]).toEqual(["MCP", 50]);
    expect(bestExams(bank, attempts).stars).toBe(0);

    const large = bankWith([MCP, ids("mcp", 200)]);
    const almost = exam(ids("mcp", 199), ["mcp200"]);
    expect(bestExams(large, [almost])).toEqual({
      topics: [{ path: MCP, best: 99 }],
      stars: 0,
      nightmare: null,
    });
  });

  test("the score is rounded down", () => {
    const attempt = exam(ids("skills", 5), ["skills6"]); // 83.3%
    expect(bestOf([attempt])[1]).toEqual(["Skills", 83]);
  });

  test("a practice quiz doesn't count", () => {
    const right = [...ids("mcp", 4), ...ids("skills", 6), ...ids("server", 2)];
    const attempt = exam(right, [], {
      mode: "practice",
      settings: DEFAULT_SETTINGS,
    });
    expect(bestExams(bank, [attempt])).toEqual(bestExams(bank, []));
  });

  test("an exam counts from half of the topic's questions on", () => {
    expect(bestOf([exam(["mcp1"])])[0]).toEqual(["MCP", null]);
    expect(bestOf([exam(["mcp1", "mcp2"])])[0]).toEqual(["MCP", 100]);
    // Of 5, 2 are too few.
    const five = bankWith([MCP, ids("mcp", 5)]);
    expect(bestOf([exam(ids("mcp", 2))], five)).toEqual([["MCP", null]]);
    expect(bestOf([exam(ids("mcp", 3))], five)).toEqual([["MCP", 100]]);
  });

  test("the questions count where they are now", () => {
    // Of the MCP questions back then, one is gone, one has moved, and there are two new ones.
    const attempt = exam(["mcp1", "mcp2", "mcp3"], ["old"]);
    const now = bankWith(
      [MCP, ["mcp1", "mcp2", "new1", "new2"]],
      [SKILLS, ["mcp3", ...ids("skills", 6)]],
    );
    expect(bestOf([attempt], now)).toEqual([
      ["MCP", 100],
      ["Skills", null], // Not a star for a single answer.
    ]);
  });

  describe("Nightmare Mode", () => {
    const everything = { settings: DEFAULT_SETTINGS };
    const [right, wrong] = [
      [...ids("mcp", 4), ...ids("skills", 6), "server1"],
      ["server2"],
    ];

    test("has the best score of an exam of every topic, also one from before there were exam topics", () => {
      const nightmare = exam(right, wrong, everything); // 91.7%
      const before = exam(right.slice(0, 6), right.slice(6).concat(wrong), {
        settings: null,
      });
      expect(bestExams(bank, [before]).nightmare).toBe(50);
      expect(bestExams(bank, [before, nightmare]).nightmare).toBe(91);
      // It counts for each topic as well.
      expect(bestOf([nightmare])).toEqual([
        ["MCP", 100],
        ["Skills", 100],
        ["Server", 50],
      ]);
      expect(bestExams(bank, [nightmare]).stars).toBe(2);
    });

    test("an exam of chosen topics doesn't count, however many there are", () => {
      const chosen = { ...DEFAULT_SETTINGS, topics: [MCP, SKILLS] };
      const attempt = exam([...right, ...wrong], [], { settings: chosen });
      expect(bestExams(bank, [attempt]).nightmare).toBeNull();
    });

    test("an exam no longer counts once the bank has more than twice its questions", () => {
      const attempt = exam([...right, ...wrong], [], everything);
      const grown = (count: number) => ({
        ...bank,
        questions: [
          ...bank.questions,
          ...bankWith([MCP, ids("new", count)]).questions,
        ],
      });
      expect(bestExams(grown(12), [attempt]).nightmare).toBe(100);
      expect(bestExams(grown(13), [attempt]).nightmare).toBeNull();
    });
  });
});
