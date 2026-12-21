// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test, vi } from "vitest";
import type { Attempt } from "@/shared/attempts/attempt";
import { saveAttempt } from "@/shared/attempts/store";
import { withDatabase } from "@/shared/database";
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
  withDatabase(async (db) => ({
    attempts: await db.getAll("attempts"),
    revisions: await db.getAllKeys("revisions"),
  }));

test("saving the same attempt twice leaves one", async () => {
  await saveAttempt(attempt("a"), QUESTIONS);
  await saveAttempt(attempt("a"), QUESTIONS);

  expect(await stored()).toEqual({
    attempts: [attempt("a")],
    revisions: [11, 12],
  });
});

test("attempts with the same questions store each question once, in the bank's order", async () => {
  await saveAttempt(attempt("a"), QUESTIONS);
  await saveAttempt(attempt("b"), QUESTIONS);

  const { attempts, revisions } = await stored();
  expect(attempts).toHaveLength(2);
  expect(revisions).toEqual([11, 12]);
  expect(await withDatabase((db) => db.get("revisions", 11))).toEqual({
    ...QUESTIONS[0],
    choices: [
      { id: 0, text: "A", correct: true },
      { id: 1, text: "B", correct: false },
    ],
  });
});

test("a blocked IndexedDB throws nothing", async () => {
  vi.stubGlobal("indexedDB", {
    open: () => {
      throw new DOMException("Blocked", "SecurityError");
    },
  });

  await expect(saveAttempt(attempt("a"), QUESTIONS)).resolves.toBeUndefined();
});
