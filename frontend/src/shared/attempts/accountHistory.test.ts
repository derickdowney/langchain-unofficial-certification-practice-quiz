// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test, vi } from "vitest";
import type { Note } from "@/shared/account/send";
import { FakeServer } from "@/shared/account/test-helpers";
import { clearHistory, loadHistory } from "@/shared/attempts/accountHistory";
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

const unfinished = (id: string): AccountQuiz => {
  const quiz = attempt(id, 1);
  const open = { ...quiz.answers[0], selected: null, correct: null };
  return { ...quiz, finished_at: null, answers: [open] };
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

test("a new device gets every finished quiz, with its questions", async () => {
  inAccount(attempt("a", 1, 2), unfinished("b"), attempt("c", 2, 3));
  const questions = [question(1), question(2)];
  const bank = { format: BANK_FORMAT, version: "a", topics: [], questions };
  await saveBank({ bank, etag: null });
  server.questions = [question(3)]; // It's not in the bank any more.
  expect(await history()).toBeUndefined(); // The browser can't know yet.

  await loadHistory(ADA);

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
  await loadHistory(ADA);
  expect(server.requests.slice(2)).toEqual(["GET /attempts"]);
});

test("without the question bank, all questions come from the server, 100 at a time", async () => {
  const revisions = Array.from({ length: 201 }, (_, i) => i + 1);
  inAccount(attempt("a", ...revisions));
  server.questions = revisions.map(question);

  await loadHistory(ADA);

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

  await loadHistory(ADA);

  const details = await readAttempt(ADA, "a");
  expect(details?.attempt).toEqual(quiz);
  expect(details?.questions[0].choices.map(({ id }) => id)).toEqual([0, 1]);
});

test("what another device has deleted goes, and what this one hasn't sent yet is sent first", async () => {
  await save(attempt("a", 1));
  await save(attempt("b", 1));
  await note("b", { attempt: attempt("b", 1), isNew: true });
  inAccount(attempt("c", 1));

  await loadHistory(ADA);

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

  await loadHistory(ADA);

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

  await loadHistory(ADA);

  expect(await history()).toEqual(["c", "b", "a"]);
});

test("a quiz that ends while its start is still on its way stays, even if another tab sends the rest", async () => {
  await note("a", { attempt: unfinished("a"), isNew: true });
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

  await loadHistory(ADA);

  expect(server.requests).toEqual(["POST /attempts", "GET /attempts"]);
  expect(await history()).toEqual(["a"]);
});

const down = async () => new Response(null, { status: 503 });

test("if something can't be sent, nothing is loaded, and the copy stays", async () => {
  await save(attempt("a", 1));
  await note("a", { attempt: attempt("a", 1), isNew: true });
  const fetchMock = vi.fn(down);
  vi.stubGlobal("fetch", fetchMock);

  await expect(loadHistory(ADA)).rejects.toThrow();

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
    await expect(loadHistory(ADA)).rejects.toThrow();
    expect(await history()).toBeUndefined();

    vi.stubGlobal("fetch", server.fetch);
    await loadHistory(ADA);
    expect(await history()).toEqual(["a"]);
    expect((await readAttempt(ADA, "a"))?.questions).toHaveLength(1);
  },
);

test("clearing the history sends what is left, and then deletes it in the account and here", async () => {
  server.questions = [question(1)];
  inAccount(attempt("a", 1), unfinished("b"));
  await loadHistory(ADA);
  await save(attempt("c", 1));
  await note("c", { attempt: attempt("c", 1), isNew: true });
  server.requests.length = 0;

  await clearHistory(ADA);

  expect(server.requests).toEqual(["POST /attempts", "DELETE /attempts"]);
  expect([...server.quizzes.keys()]).toEqual(["b"]);
  expect(await history()).toEqual([]);
});

test.each([
  ["something can't be sent", "POST"],
  ["the server can't delete it", "DELETE"],
])("if %s, the whole history stays", async (_, broken) => {
  server.questions = [question(1)];
  inAccount(attempt("a", 1));
  await loadHistory(ADA);
  await note("b", { attempt: attempt("b", 1), isNew: true });
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
    init?.method === broken ? down() : server.fetch(url, init),
  );

  await expect(clearHistory(ADA)).rejects.toThrow();

  expect(server.quizzes.has("a")).toBe(true);
  expect(await history()).toEqual(["a"]);
});
