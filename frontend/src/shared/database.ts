/** The browser's database, in IndexedDB. This is the only module that opens it. */
import { openDB, type DBSchema, type IDBPDatabase } from "idb";

const NAME = "langchain-quiz";
const VERSION = 3; // The next one is 5: the branch `flag-questions` has used 4 (task 5H).

/**
 * Every value is `unknown`, because other code may have written it: an older or newer version of
 * the app. The module that reads a store checks what it gets.
 */
export interface QuizDatabase extends DBSchema {
  bank: { key: string; value: unknown };
  quizzes: { key: string; value: unknown };
  /** Finished quizzes, by their ID. Only the visitor ever deletes them. */
  attempts: { key: string; value: unknown };
  /** The questions that attempts asked, by revision ID, as they are in the bank. */
  revisions: { key: number; value: unknown };
}

function upgrade(db: IDBPDatabase<QuizDatabase>, oldVersion: number) {
  // To add a store: raise VERSION and add a line here. Never change or remove a store, because
  // older code may still use it (see `open`).
  if (oldVersion < 1) db.createObjectStore("bank");
  if (oldVersion < 2) db.createObjectStore("quizzes");
  if (oldVersion < 3) {
    db.createObjectStore("attempts");
    db.createObjectStore("revisions");
  }
}

/** The database can be newer than this code: after a rollback, or in a tab from before a deploy. */
async function open(): Promise<IDBPDatabase<QuizDatabase>> {
  try {
    return await openDB<QuizDatabase>(NAME, VERSION, { upgrade });
  } catch (error) {
    if (error instanceof DOMException && error.name === "VersionError") {
      return openDB<QuizDatabase>(NAME); // As it is. It has every store this code knows.
    }
    throw error;
  }
}

/**
 * Open the database for one action, then close it. A connection left open in one tab would stop
 * another tab from upgrading the database.
 */
export async function withDatabase<T>(
  action: (database: IDBPDatabase<QuizDatabase>) => Promise<T>,
): Promise<T> {
  const database = await open();
  try {
    return await action(database);
  } finally {
    database.close();
  }
}
