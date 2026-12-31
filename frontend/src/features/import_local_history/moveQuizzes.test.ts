// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test, vi } from "vitest";
import { moveQuizzes } from "@/features/import_local_history/moveQuizzes";
import { saveDeclinedMove } from "@/shared/account/declinedMove";
import { inTurn } from "@/shared/account/send";
import { FakeServer } from "@/shared/account/test-helpers";
import { isAttempt, type AccountQuiz } from "@/shared/attempts/attempt";
import { readAttempt, saveAttempt } from "@/shared/attempts/store";
import { withDatabase } from "@/shared/database";
import type { BankQuestion } from "@/shared/question_bank/bank";
import { recordAction } from "@/shared/telemetry";

vi.mock("@/shared/telemetry");

const ADA = "user_ada";

const question: BankQuestion = {
  id: "one",
  revision_id: 11,
  type: "true_false",
  section: "build",
  topic: ["Course"],
  prompt: "Is one a number?",
  choices: [
    { id: 0, text: "True", correct: true },
    { id: 1, text: "False", correct: false },
  ],
  tags: [],
};

function quiz(id: string, isFinished = true): AccountQuiz {
  const answer = {
    question_id: "one",
    revision_id: 11,
    choice_order: [1, 0],
    ...(isFinished
      ? { selected: [1], correct: false }
      : { selected: null, correct: null }),
  };
  return {
    id,
    mode: "practice",
    settings: null,
    bank_version: "a",
    started_at: "2026-12-16T21:43:42.000Z",
    finished_at: isFinished ? "2026-12-16T21:50:00.000Z" : null,
    answers: [answer],
  };
}

const [a, b, c, d] = ["a", "b", "c", "d"].map((id) => quiz(id));
const unfinished = quiz("unfinished", false);

let server: FakeServer;
const remove = vi.fn(async () => {});
const onMoved = vi.fn();

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // An empty database for each test.
  localStorage.clear();
  vi.clearAllMocks();
  server = new FakeServer({ id: ADA, email: "ada@example.com" });
  vi.stubGlobal("fetch", server.fetch);
});

/** Puts them into the browser's own database, and moves them. */
async function move(...quizzes: AccountQuiz[]) {
  for (const attempt of quizzes.filter(isAttempt)) {
    await saveAttempt(null, attempt, [question]);
  }
  await moveQuizzes(ADA, quizzes, { remove, onMoved });
}

const here = () => withDatabase(null, (db) => db.getAllKeys("attempts"));
const questionsHere = () =>
  withDatabase(null, (db) => db.getAllKeys("revisions"));
const moved = () => onMoved.mock.calls.map(([{ id }]) => id);

/** The server answers requests like this one in another way. The real one never hears of them. */
function answerWith(
  isMeant: (quiz: AccountQuiz) => boolean,
  answer: () => Response | Promise<Response>,
) {
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) =>
    isMeant(JSON.parse(init!.body as string))
      ? answer()
      : server.fetch(url, init),
  );
}

test("quizzes move one after the other, as they are, and leave nothing here", async () => {
  await move(a, b, unfinished);

  expect([...server.quizzes.values()]).toEqual([a, b, unfinished]);
  expect(server.requests).toEqual(Array(3).fill("POST /attempts"));
  expect(moved()).toEqual(["a", "b", "unfinished"]);
  expect(remove.mock.calls).toEqual([[a], [b], [unfinished]]);
  expect(await here()).toEqual([]);
  expect(await questionsHere()).toEqual([]);
});

test("they wait for the account's other requests, such as an answer or a deletion", async () => {
  let release = () => {};
  void inTurn(() => new Promise<void>((resolve) => (release = resolve)));
  const moving = move(a);
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(server.requests).toEqual([]);

  release();
  await moving;
  expect(server.requests).toEqual(["POST /attempts"]);
});

test("a finished quiz is in this browser's copy of the account at once, with its questions", async () => {
  await move(a, unfinished);

  expect(await readAttempt(ADA, "a")).toEqual({
    attempt: a,
    questions: [{ ...question, choices: question.choices.toReversed() }],
  });
  // An unfinished one has to come from the account: else the next load would take it for one that was deleted.
  expect(await withDatabase(ADA, (db) => db.getAllKeys("attempts"))).toEqual([
    "a",
  ]);
});

test("what the server refuses stays here, and the others move all the same", async () => {
  answerWith(
    ({ id }) => id === "b",
    () => new Response(null, { status: 422 }),
  );
  await move(a, b, c);

  expect([...server.quizzes.keys()]).toEqual(["a", "c"]);
  expect(moved()).toEqual(["a", "c"]);
  expect(remove).not.toHaveBeenCalledWith(b);
  expect(await here()).toEqual(["b"]);
  expect(await questionsHere()).toEqual([11]);
  expect(await readAttempt(ADA, "b")).toBeNull();
  expect(vi.mocked(recordAction).mock.calls).toEqual([
    ["quiz.refused", { "quiz.id": "b", "response.status": 422 }],
  ]);
});

test.each([
  ["there is no network", () => Promise.reject(new TypeError("no network"))],
  ["the session has ended", () => new Response(null, { status: 401 })],
  ["the server is overloaded", () => new Response(null, { status: 429 })],
  ["the server is broken", () => new Response(null, { status: 503 })],
])(
  "if %s after the third one, the rest stays here, and moves the next time",
  async (_, answer) => {
    const asked: string[] = [];
    answerWith(({ id }) => {
      asked.push(id);
      return asked.length > 3;
    }, answer);
    await expect(move(a, b, c, d, unfinished)).rejects.toThrow();

    expect(asked).toEqual(["a", "b", "c", "d"]); // It doesn't try the last one.
    expect(moved()).toEqual(["a", "b", "c"]);
    expect(await here()).toEqual(["d"]);
    expect(recordAction).not.toHaveBeenCalled();

    vi.stubGlobal("fetch", server.fetch);
    await move(d, unfinished);
    expect(server.quizzes.size).toBe(5);
    expect(await here()).toEqual([]);
  },
);

test("once the account is full, the rest stays here, and isn't even tried", async () => {
  server.room = 2;
  await expect(move(a, b, c, d)).rejects.toThrow("413");

  expect(server.requests).toEqual(Array(3).fill("POST /attempts"));
  expect(moved()).toEqual(["a", "b"]);
  expect(await here()).toEqual(["c", "d"]);
  expect(recordAction).not.toHaveBeenCalled(); // It's no fault.
});

test("the same quizzes a second time change nothing in the account", async () => {
  await move(a, unfinished);
  const before = structuredClone([...server.quizzes.values()]);

  await move(a, unfinished);

  expect([...server.quizzes.values()]).toEqual(before);
  expect(await here()).toEqual([]);
});

test("after a No in the meantime, the rest stays here", async () => {
  onMoved.mockImplementationOnce(() => saveDeclinedMove(ADA, true));
  await move(a, b, c);

  expect([...server.quizzes.keys()]).toEqual(["a"]);
  expect(await here()).toEqual(["b", "c"]);
});

test("the No of another account doesn't count", async () => {
  saveDeclinedMove("user_bob", true);
  await move(a);

  expect(await here()).toEqual([]);
});
