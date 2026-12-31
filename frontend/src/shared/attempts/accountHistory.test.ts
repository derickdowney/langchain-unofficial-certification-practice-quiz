// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test, vi } from "vitest";
import type { Note } from "@/shared/account/send";
import { FakeServer } from "@/shared/account/test-helpers";
import {
  clearHistory,
  loadHistory,
  type LoadedQuizzes,
  type OnLoad,
} from "@/shared/attempts/accountHistory";
import type { AccountQuiz, Attempt } from "@/shared/attempts/attempt";
import {
  readAttempt,
  readAttempts,
  saveAttempt,
} from "@/shared/attempts/store";
import { withDatabase } from "@/shared/database";
import { BANK_FORMAT, type BankQuestion } from "@/shared/question_bank/bank";
import { saveBank } from "@/shared/question_bank/store";

const ADA = "user_ada";

let server: FakeServer;

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // An empty database for each test.
  server = new FakeServer({ id: ADA, email: "ada@example.com" });
  vi.stubGlobal("fetch", server.fetch);
});

const question = (revision_id: number): BankQuestion => ({
  id: `question ${revision_id}`,
  revision_id,
  type: "true_false",
  section: "build",
  topic: ["Course"],
  prompt: `Wording ${revision_id}`,
  choices: [
    { id: 0, text: "True", correct: true },
    { id: 1, text: "False", correct: false },
  ],
  tags: [],
});

/** A finished quiz of these questions. The later its ID is in the alphabet, the newer it is. */
const attempt = (id: string, ...revisions: number[]): Attempt => ({
  id,
  mode: "exam",
  settings: null,
  bank_version: "a",
  started_at: "2026-12-16T21:43:42.000Z",
  finished_at: `2026-12-16T21:50:00.${id.charCodeAt(0)}0Z`,
  answers: revisions.map((revision_id) => ({
    question_id: `question ${revision_id}`,
    revision_id,
    choice_order: [1, 0],
    selected: [0],
    correct: true,
  })),
});

/** Its last question has no answer. */
const unfinished = (id: string, ...revisions: number[]): AccountQuiz => {
  const { answers, ...quiz } = attempt(id, ...revisions);
  const open = { ...answers.at(-1)!, selected: null, correct: null };
  return {
    ...quiz,
    finished_at: null,
    answers: [...answers.slice(0, -1), open],
  };
};

/** What the account has already. */
const inAccount = (...quizzes: AccountQuiz[]) => {
  for (const quiz of quizzes) server.quizzes.set(quiz.id, quiz);
};
/** What this browser has already. */
const save = (quiz: Attempt) =>
  saveAttempt(
    ADA,
    quiz,
    quiz.answers.map(({ revision_id }) => question(revision_id)),
  );
const note = (id: string, value: Note) =>
  withDatabase(ADA, (db) => db.put("unsent", value, id));
const history = async () => (await readAttempts(ADA))?.map(({ id }) => id);
const unsent = () => withDatabase(ADA, (db) => db.getAllKeys("unsent"));

/** Loads the account. `onLoaded` gets what is there for the quizzes in progress. */
const load = (onLoaded: Awaited<ReturnType<OnLoad>> = async () => {}) =>
  loadHistory(ADA, async () => onLoaded);

test("a new device gets every finished quiz, with its questions", async () => {
  inAccount(attempt("a", 1, 2), unfinished("b", 1), attempt("c", 2, 3));
  const questions = [question(1), question(2)];
  const bank = { format: BANK_FORMAT, version: "a", topics: [], questions };
  await saveBank({ bank, etag: null });
  server.questions = [question(3)]; // It's not in the bank any more.
  expect(await history()).toBeUndefined(); // The browser can't know yet.

  await load();

  expect(await readAttempts(ADA)).toEqual([
    attempt("c", 2, 3),
    attempt("a", 1, 2),
  ]);
  const details = await readAttempt(ADA, "c");
  expect(details?.questions.map(({ prompt }) => prompt)).toEqual([
    "Wording 2",
    "Wording 3",
  ]);
  expect(server.requests).toEqual(["GET /attempts", "GET /question-revisions"]);

  // The next time, the questions are here already.
  await load();
  expect(server.requests.slice(2)).toEqual(["GET /attempts"]);
});

test("the quizzes in progress come with their questions, even if one of them isn't in the bank any more", async () => {
  await note("a", { attempt: attempt("a", 1), isNew: true });
  inAccount(unfinished("b", 1, 4), unfinished("c", 1));
  const questions = [question(1)];
  const bank = { format: BANK_FORMAT, version: "a", topics: [], questions };
  await saveBank({ bank, etag: null });
  server.questions = [question(4)];
  const onLoaded = vi.fn<(loaded: LoadedQuizzes) => Promise<void>>(async () => {
    expect(await history()).toEqual(["a"]); // It's saved already.
  });

  await loadHistory(ADA, async () => {
    server.requests.push("Now");
    return onLoaded;
  });

  expect(server.requests).toEqual([
    "POST /attempts",
    "Now",
    "GET /attempts",
    "GET /question-revisions",
  ]);
  expect(onLoaded).toHaveBeenCalledOnce();
  const [{ quizzes, questions: asked }] = onLoaded.mock.calls[0];
  expect(quizzes.map(({ id }) => id).toSorted()).toEqual(["a", "b", "c"]);
  // Only for those in progress, and with the choices in the order that they had in the quiz.
  const shown = (id: number) => ({
    ...question(id),
    choices: question(id).choices.toReversed(),
  });
  expect(asked).toEqual(
    new Map([
      ["b", [shown(1), shown(4)]],
      ["c", [shown(1)]],
    ]),
  );
});

test("a quiz in progress without all of its questions is left out", async () => {
  inAccount(unfinished("b", 1, 4), unfinished("c", 1));
  server.questions = [question(1)];
  let asked: string[] = [];

  await load(async ({ questions }) => {
    asked = [...questions.keys()];
  });

  expect(asked).toEqual(["c"]);
});

test("without the question bank, all questions come from the server, 100 at a time", async () => {
  const revisions = Array.from({ length: 201 }, (_, i) => i + 1);
  inAccount(attempt("a", ...revisions));
  server.questions = revisions.map(question);

  await load();

  expect((await readAttempt(ADA, "a"))?.questions).toHaveLength(201);
  expect(server.requests).toEqual([
    "GET /attempts",
    ...Array(3).fill("GET /question-revisions"),
  ]);
});

test("a quiz from before its choices had an order comes back in the bank's", async () => {
  const quiz = attempt("a", 1);
  delete quiz.answers[0].choice_order;
  inAccount(quiz);
  server.questions = [question(1)];

  await load();

  const details = await readAttempt(ADA, "a");
  expect(details?.attempt).toEqual(quiz);
  expect(details?.questions[0].choices.map(({ id }) => id)).toEqual([0, 1]);
});

test("what another device has deleted goes, and what this one hasn't sent yet is sent first", async () => {
  await save(attempt("a", 1));
  await save(attempt("b", 1));
  await note("b", { attempt: attempt("b", 1), isNew: true });
  inAccount(attempt("c", 1));

  await load();

  expect(await history()).toEqual(["c", "b"]);
  expect([...server.quizzes.keys()]).toEqual(["c", "b"]);
  expect(server.requests).toEqual(["POST /attempts", "GET /attempts"]);
});

test("the account's own grading replaces the browser's", async () => {
  const quiz = attempt("a", 1);
  await save(quiz);
  const graded = {
    ...quiz,
    answers: [{ ...quiz.answers[0], correct: false }],
  };
  inAccount(graded);

  await load();

  expect(await readAttempts(ADA)).toEqual([graded]);
});

test("a quiz that ends while the history is loading stays, in this tab and in another one", async () => {
  await save(attempt("a", 1));
  inAccount(attempt("a", 1));
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const response = await server.fetch(url, init);
    if (url === "/api/attempts") {
      // Here, nothing is sent before the history is loaded.
      await save(attempt("b", 1));
      await note("b", { attempt: attempt("b", 1), isNew: true });
      // The other tab has sent it already.
      await save(attempt("c", 1));
    }
    return response;
  });

  await load();

  expect(await history()).toEqual(["c", "b", "a"]);
});

test("a quiz that ends while its start is still on its way stays, even if another tab sends the rest", async () => {
  await note("a", { attempt: unfinished("a", 1), isNew: true });
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const response = await server.fetch(url, init);
    if (init?.method === "POST") {
      await save(attempt("a", 1));
      await note("a", { attempt: attempt("a", 1), isNew: true });
    } else {
      // The list already says that it's unfinished.
      await withDatabase(ADA, (db) => db.delete("unsent", "a"));
    }
    return response;
  });

  await load();

  expect(server.requests).toEqual(["POST /attempts", "GET /attempts"]);
  expect(await history()).toEqual(["a"]);
});

const down = async () => new Response(null, { status: 503 });

test("if something can't be sent, nothing is loaded, and the copy stays", async () => {
  await save(attempt("a", 1));
  await note("a", { attempt: attempt("a", 1), isNew: true });
  const fetchMock = vi.fn(down);
  vi.stubGlobal("fetch", fetchMock);

  await expect(load()).rejects.toThrow();

  expect(fetchMock).toHaveBeenCalledOnce();
  expect(await history()).toBeUndefined();
  expect(await withDatabase(ADA, (db) => db.getAllKeys("attempts"))).toEqual([
    "a",
  ]);
});

test.each(["/api/attempts", "/api/question-revisions?id=1"])(
  "if %s fails, the copy stays as it is, and the next load gets everything",
  async (broken) => {
    inAccount(attempt("a", 1));
    server.questions = [question(1)];
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
      url === broken ? down() : server.fetch(url, init),
    );
    await expect(load()).rejects.toThrow();
    expect(await history()).toBeUndefined();

    vi.stubGlobal("fetch", server.fetch);
    await load();
    expect(await history()).toEqual(["a"]);
    expect((await readAttempt(ADA, "a"))?.questions).toHaveLength(1);
  },
);

test("clearing the history sends what is left, and then deletes it in the account and here", async () => {
  server.questions = [question(1)];
  inAccount(attempt("a", 1), unfinished("b", 1));
  await load();
  await save(attempt("c", 1));
  await note("c", { attempt: attempt("c", 1), isNew: true });
  server.requests.length = 0;

  await clearHistory(ADA);

  expect(server.requests).toEqual(["POST /attempts", "DELETE /attempts"]);
  expect([...server.quizzes.keys()]).toEqual(["b"]);
  expect(await history()).toEqual([]);
});

test("what a full account has no room for stays here, and the rest is loaded", async () => {
  server.questions = [question(1)];
  inAccount(attempt("a", 1));
  server.room = 1;
  await save(attempt("b", 1));
  await note("b", { attempt: attempt("b", 1), isNew: true });

  await load();

  expect([...server.quizzes.keys()]).toEqual(["a"]);
  expect(await history()).toEqual(["b", "a"]);
});

test("clearing the history of a full account deletes what waits here too, and makes room for an unfinished quiz", async () => {
  server.questions = [question(1)];
  inAccount(attempt("a", 1));
  server.room = 1;
  await load();
  await save(attempt("b", 1));
  await note("b", { attempt: attempt("b", 1), isNew: true });
  await note("c", { attempt: unfinished("c", 1), isNew: true });
  let isDown = true;
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
    isDown && init?.method === "DELETE" ? down() : server.fetch(url, init),
  );

  // As long as that doesn't work, all of it stays.
  await expect(clearHistory(ADA)).rejects.toThrow();
  expect(await history()).toEqual(["b", "a"]);
  expect(await unsent()).toEqual(["b", "c"]);

  isDown = false;
  await clearHistory(ADA);
  expect(await history()).toEqual([]);
  expect(await unsent()).toEqual([]);
  expect([...server.quizzes.keys()]).toEqual(["c"]);
});

test.each([
  ["something can't be sent", "POST"],
  ["the server can't delete it", "DELETE"],
])("if %s, the whole history stays", async (_, broken) => {
  server.questions = [question(1)];
  inAccount(attempt("a", 1));
  await load();
  await note("b", { attempt: attempt("b", 1), isNew: true });
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
    init?.method === broken ? down() : server.fetch(url, init),
  );

  await expect(clearHistory(ADA)).rejects.toThrow();

  expect(server.quizzes.has("a")).toBe(true);
  expect(await history()).toEqual(["a"]);
});
