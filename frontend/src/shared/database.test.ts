// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { openDB } from "idb";
import { beforeEach, expect, test, vi } from "vitest";
import {
  closeAccountDatabase,
  deleteAccountDatabase,
  withDatabase,
  type Owner,
} from "@/shared/database";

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

  await withDatabase(null, async (db) => {
    expect(await db.get("bank", "current")).toEqual({ the: "bank" });
    await db.put("quizzes", { a: "quiz" }, "practice");
  });
  expect(
    await withDatabase(null, (db) => db.get("quizzes", "practice")),
  ).toEqual({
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

  expect(await withDatabase(null, (db) => db.get("bank", "current"))).toEqual({
    the: "bank",
  });
  expect(await withDatabase(null, (db) => Promise.resolve(db.version))).toBe(
    99,
  );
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

  await withDatabase(null, async (db) => {
    expect(await db.get("quizzes", "practice")).toEqual({ a: "quiz" });
    await db.put("attempts", { an: "attempt" }, "quiz-1");
    await db.put("revisions", { a: "question" }, 7);
  });
  expect(await withDatabase(null, (db) => db.get("revisions", 7))).toEqual({
    a: "question",
  });
});

test("an account's quizzes from before version 5 are still to be sent, and the browser's own never are", async () => {
  for (const name of ["langchain-quiz", "langchain-quiz user_0"]) {
    const before = await openDB(name, 3, {
      upgrade: (db) => {
        for (const store of ["bank", "quizzes", "attempts", "revisions"]) {
          db.createObjectStore(store);
        }
      },
    });
    await before.put("attempts", { id: "a" }, "a");
    await before.put("attempts", { id: "b" }, "b");
    before.close();
  }
  const unsent = (owner: Owner) =>
    withDatabase(owner, (db) => db.getAll("unsent"));

  expect(await unsent("user_0")).toEqual([
    { attempt: { id: "a" }, isNew: true },
    { attempt: { id: "b" }, isNew: true },
  ]);
  expect(await unsent(null)).toEqual([]);
  expect(
    await withDatabase("user_0", (db) => db.getAllKeys("attempts")),
  ).toEqual(["a", "b"]);
});

// Another account in each test, because a page can't open an account's database again after it was closed.

const names = async () =>
  (await indexedDB.databases()).map(({ name }) => name).toSorted();
const write = (owner: Owner, value: string) =>
  withDatabase(owner, (db) => db.put("quizzes", value, "practice"));
const read = (owner: Owner) =>
  withDatabase(owner, (db) => db.get("quizzes", "practice"));

test("each account has a database of its own, and the browser's own keeps its name", async () => {
  await write(null, "nobody's");
  await write("user_1", "the first one's");
  await write("user_2", "the second one's");

  expect(await names()).toEqual([
    "langchain-quiz", // Changing it would lose every visitor's quizzes.
    "langchain-quiz user_1",
    "langchain-quiz user_2",
  ]);
  expect(await read(null)).toBe("nobody's");
  expect(await read("user_1")).toBe("the first one's");
  expect(await read("user_2")).toBe("the second one's");
});

test("deleting an account's database leaves the others, and no late step brings it back", async () => {
  await write(null, "nobody's");
  await write("user_3", "the third one's");
  await write("user_4", "the fourth one's");

  await deleteAccountDatabase("user_3");
  await expect(write("user_3", "late")).rejects.toThrow();
  await expect(read("user_3")).rejects.toThrow();

  expect(await names()).toEqual(["langchain-quiz", "langchain-quiz user_4"]);
  expect(await read(null)).toBe("nobody's");
  expect(await read("user_4")).toBe("the fourth one's");
});

test("closing an account's database only keeps this page out", async () => {
  await write("user_5", "the fifth one's");

  closeAccountDatabase("user_5");

  await expect(read("user_5")).rejects.toThrow();
  const database = await openDB("langchain-quiz user_5"); // As the next page does.
  expect(await database.get("quizzes", "practice")).toBe("the fifth one's");
  database.close();
});

test("a deletion waits for a tab that is using the database, but not forever", async () => {
  await write("user_6", "the sixth one's");
  const otherTab = await openDB("langchain-quiz user_6");
  setTimeout(() => otherTab.close(), 50);
  await deleteAccountDatabase("user_6");
  expect(await names()).toEqual([]);

  await write("user_7", "the seventh one's");
  const stuckTab = await openDB("langchain-quiz user_7");
  vi.useFakeTimers({ toFake: ["setTimeout"] });
  const deletion = deleteAccountDatabase("user_7");
  await vi.advanceTimersByTimeAsync(2000);
  vi.useRealTimers();
  await deletion;
  expect(await names()).toEqual(["langchain-quiz user_7"]);
  stuckTab.close();
});

test("without IndexedDB, there's nothing to delete, and it doesn't fail", async () => {
  vi.stubGlobal("indexedDB", undefined);
  await expect(deleteAccountDatabase("user_8")).resolves.toBeUndefined();
});
