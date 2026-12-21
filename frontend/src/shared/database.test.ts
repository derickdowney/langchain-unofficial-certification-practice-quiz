// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { openDB } from "idb";
import { beforeEach, expect, test, vi } from "vitest";
import { withDatabase } from "@/shared/database";

// An empty database for each test.
beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory());
});

test("a version 1 database keeps its bank, and gains the quizzes", async () => {
  const before = await openDB("langchain-quiz", 1, {
    upgrade: (db) => db.createObjectStore("bank"),
  });
  await before.put("bank", { the: "bank" }, "current");
  before.close();

  await withDatabase(async (db) => {
    expect(await db.get("bank", "current")).toEqual({ the: "bank" });
    await db.put("quizzes", { a: "quiz" }, "practice");
  });
  expect(await withDatabase((db) => db.get("quizzes", "practice"))).toEqual({
    a: "quiz",
  });
});

test("a newer database, from a later version of the app, still works", async () => {
  const newer = await openDB("langchain-quiz", 99, {
    upgrade: (db) => {
      db.createObjectStore("bank");
      db.createObjectStore("quizzes");
      db.createObjectStore("from-the-future");
    },
  });
  await newer.put("bank", { the: "bank" }, "current");
  newer.close();

  expect(await withDatabase((db) => db.get("bank", "current"))).toEqual({
    the: "bank",
  });
  expect(await withDatabase((db) => Promise.resolve(db.version))).toBe(99);
});

test("a version 2 database keeps its quiz, and gains the attempts and their questions", async () => {
  const before = await openDB("langchain-quiz", 2, {
    upgrade: (db) => {
      db.createObjectStore("bank");
      db.createObjectStore("quizzes");
    },
  });
  await before.put("quizzes", { a: "quiz" }, "practice");
  before.close();

  await withDatabase(async (db) => {
    expect(await db.get("quizzes", "practice")).toEqual({ a: "quiz" });
    await db.put("attempts", { an: "attempt" }, "quiz-1");
    await db.put("revisions", { a: "question" }, 7);
  });
  expect(await withDatabase((db) => db.get("revisions", 7))).toEqual({
    a: "question",
  });
});
