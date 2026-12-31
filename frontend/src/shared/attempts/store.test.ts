// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test, vi } from "vitest";
import type { Note } from "@/shared/account/send";
import type { Attempt } from "@/shared/attempts/attempt";
import {
  clearAttempts,
  deleteAttempt,
  readAttempt,
  readAttempts,
  saveAttempt,
} from "@/shared/attempts/store";
import { withDatabase, type Owner } from "@/shared/database";
import type { BankQuestion } from "@/shared/question_bank/bank";

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // An empty database for each test.
});

function question(id: string, revision_id: number): BankQuestion {
  return {
    id,
    revision_id,
    type: "single_choice",
    section: "build",
    topic: ["Course"],
    prompt: id,
    // In the order a quiz showed them.
    choices: [
      { id: 1, text: "B", correct: false },
      { id: 0, text: "A", correct: true },
    ],
    tags: [],
  };
}

const QUESTIONS = [question("one", 11), question("two", 12)];

function attempt(id: string): Attempt {
  return {
    id,
    mode: "exam",
    settings: null,
    bank_version: "a",
    started_at: "2026-12-16T21:43:42.000Z",
    finished_at: "2026-12-16T21:50:00.000Z",
    answers: QUESTIONS.map((q) => ({
      question_id: q.id,
      revision_id: q.revision_id,
      selected: [0],
      correct: true,
    })),
  };
}

const stored = () =>
  withDatabase(null, async (db) => ({
    attempts: await db.getAll("attempts"),
    revisions: await db.getAllKeys("revisions"),
  }));

test("saving the same attempt twice leaves one", async () => {
  await saveAttempt(null, attempt("a"), QUESTIONS);
  await saveAttempt(null, attempt("a"), QUESTIONS);

  expect(await stored()).toEqual({
    attempts: [attempt("a")],
    revisions: [11, 12],
  });
});

test("attempts with the same questions store each question once, in the bank's order", async () => {
  await saveAttempt(null, attempt("a"), QUESTIONS);
  await saveAttempt(null, attempt("b"), QUESTIONS);

  const { attempts, revisions } = await stored();
  expect(attempts).toHaveLength(2);
  expect(revisions).toEqual([11, 12]);
  expect(await withDatabase(null, (db) => db.get("revisions", 11))).toEqual({
    ...QUESTIONS[0],
    choices: [
      { id: 0, text: "A", correct: true },
      { id: 1, text: "B", correct: false },
    ],
  });
});

test("the attempts come back with the newest first", async () => {
  const ended = (id: string, finished_at: string) =>
    saveAttempt(null, { ...attempt(id), finished_at }, QUESTIONS);
  await ended("a", "2026-12-16T21:50:00.000Z");
  await ended("b", "2027-01-02T08:00:00.000Z");
  await ended("c", "2026-12-16T21:49:59.999Z");

  expect((await readAttempts(null))?.map(({ id }) => id)).toEqual([
    "b",
    "a",
    "c",
  ]);
});

test("an attempt comes back with its questions, their choices in the order the quiz showed them", async () => {
  const [one, two] = attempt("a").answers;
  const saved = {
    ...attempt("a"),
    answers: [{ ...two, choice_order: [1, 0] }, one], // `one` is from before there was an order.
  };
  await saveAttempt(null, attempt("other"), QUESTIONS);
  await saveAttempt(null, saved, QUESTIONS.toReversed());

  const details = await readAttempt(null, "a");
  expect(details?.attempt).toEqual(saved);
  expect(
    details?.questions.map(({ id, choices }) => [id, choices.map((c) => c.id)]),
  ).toEqual([
    ["two", [1, 0]],
    ["one", [0, 1]],
  ]);
  expect(await readAttempt(null, "unknown")).toBeNull();
});

test("clearing leaves no attempt and none of their questions, but everything else", async () => {
  await saveAttempt(null, attempt("a"), QUESTIONS);
  await saveAttempt(null, attempt("b"), QUESTIONS);
  await withDatabase(null, (db) => db.put("quizzes", "In progress", "exam"));
  await withDatabase(null, (db) => db.put("bank", "The bank", "bank"));

  await clearAttempts(null);
  expect(await stored()).toEqual({ attempts: [], revisions: [] });
  expect(await withDatabase(null, (db) => db.getAll("quizzes"))).toHaveLength(
    1,
  );
  expect(await withDatabase(null, (db) => db.getAll("bank"))).toHaveLength(1);

  await saveAttempt(null, attempt("c"), QUESTIONS);
  expect((await readAttempt(null, "c"))?.questions).toHaveLength(2);
});

test("clearing also removes the notes of finished quizzes that the account has never had", async () => {
  const finished = attempt("a");
  const notes: Record<string, Note> = {
    // It was finished in another tab just now, and the account has it as unfinished.
    "its last answer": { attempt: finished, isNew: false },
    "never saved": { attempt: finished, isNew: true },
    "in progress": { attempt: { ...finished, finished_at: null }, isNew: true },
    deleted: { deleted: true },
  };
  await withDatabase("user_ada", async (db) => {
    for (const [id, note] of Object.entries(notes)) {
      await db.put("unsent", note, id);
    }
  });

  await clearAttempts("user_ada");

  expect(
    await withDatabase("user_ada", (db) => db.getAllKeys("unsent")),
  ).toEqual(["deleted", "in progress", "its last answer"]);
});

test("deleting one attempt leaves the others and their questions, and the last one takes the questions along", async () => {
  await saveAttempt(null, attempt("a"), QUESTIONS);
  await saveAttempt(null, attempt("b"), QUESTIONS);
  await saveAttempt("user_ada", attempt("a"), QUESTIONS);

  await deleteAttempt(null, "a");
  expect(await stored()).toEqual({
    attempts: [attempt("b")],
    revisions: [11, 12],
  });

  await deleteAttempt(null, "b");
  expect(await stored()).toEqual({ attempts: [], revisions: [] });
  expect((await readAttempt("user_ada", "a"))?.questions).toHaveLength(2);
});

test("each account has a history of its own, and so does the browser", async () => {
  await saveAttempt(null, attempt("nobody's"), QUESTIONS);
  await saveAttempt("user_ada", attempt("ada's"), QUESTIONS);
  await saveAttempt("user_bob", attempt("bob's"), QUESTIONS);
  const ids = (owner: Owner) =>
    withDatabase(owner, (db) => db.getAllKeys("attempts"));
  expect(await ids(null)).toEqual(["nobody's"]);
  expect(await ids("user_ada")).toEqual(["ada's"]);
  expect((await readAttempt("user_ada", "ada's"))?.questions).toHaveLength(2);
  expect(await readAttempt("user_ada", "bob's")).toBeNull();

  await clearAttempts("user_ada");

  expect(await ids("user_ada")).toEqual([]);
  expect(await ids("user_bob")).toEqual(["bob's"]);
  expect((await readAttempt(null, "nobody's"))?.questions).toHaveLength(2);
});

test("an account's history is unknown until it has been here once", async () => {
  await saveAttempt("user_ada", attempt("a"), QUESTIONS);
  expect(await readAttempts("user_ada")).toBeNull();

  await withDatabase("user_ada", (db) => db.put("loaded", true, "attempts"));
  expect(await readAttempts("user_ada")).toHaveLength(1);
});

test("a blocked IndexedDB throws nothing", async () => {
  vi.stubGlobal("indexedDB", {
    open: () => {
      throw new DOMException("Blocked", "SecurityError");
    },
  });

  await expect(
    saveAttempt(null, attempt("a"), QUESTIONS),
  ).resolves.toBeUndefined();
  await expect(clearAttempts(null)).resolves.toBeUndefined();
  await expect(deleteAttempt(null, "a")).resolves.toBeUndefined();
  expect(await readAttempts(null)).toEqual([]);
  expect(await readAttempts("user_ada")).toBeNull();
  expect(await readAttempt(null, "a")).toBeNull();
});
