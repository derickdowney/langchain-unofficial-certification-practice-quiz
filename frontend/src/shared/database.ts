/** The browser's databases, in IndexedDB. This is the only module that opens them. */
import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from "idb";

/**
 * Whose quizzes: the ID of an account, or `null` for the browser's own, which are from visitors who weren't
 * signed in. Each owner has a database of their own, so people who share a browser never see each other's.
 */
export type Owner = string | null;

const VERSION = 3; // The next one is 5: the branch `flag-questions` has used 4 (task 5H).

/**
 * Every value is `unknown`, because other code may have written it: an older or newer version of
 * the app. The module that reads a store checks what it gets.
 */
export interface QuizDatabase extends DBSchema {
  /** Only in the browser's own database, because it's the same for everybody. */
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

const nameOf = (owner: Owner) =>
  owner === null ? "langchain-quiz" : `langchain-quiz ${owner}`;

/** The accounts that `closeAccountDatabase` was called for. */
const closed = new Set<Owner>();

/** The database can be newer than this code: after a rollback, or in a tab from before a deploy. */
async function open(owner: Owner): Promise<IDBPDatabase<QuizDatabase>> {
  if (closed.has(owner)) {
    throw new Error("This account has been signed out");
  }
  const name = nameOf(owner);
  try {
    return await openDB<QuizDatabase>(name, VERSION, { upgrade });
  } catch (error) {
    if (error instanceof DOMException && error.name === "VersionError") {
      return openDB<QuizDatabase>(name); // As it is. It has every store this code knows.
    }
    throw error;
  }
}

/**
 * Open the owner's database for one action, then close it. A connection left open in one tab would stop
 * another tab from upgrading the database, or from deleting it.
 */
export async function withDatabase<T>(
  owner: Owner,
  action: (database: IDBPDatabase<QuizDatabase>) => Promise<T>,
): Promise<T> {
  const database = await open(owner);
  try {
    return await action(database);
  } finally {
    database.close();
  }
}

/**
 * For a page that is about to be left, because the account was signed out: from now on, it can't open the
 * account's database. Until the next page is there, which can take seconds, a late step would bring back what
 * was deleted.
 */
export function closeAccountDatabase(account: string): void {
  closed.add(account);
}

/**
 * Deletes everything of an account from this browser, and closes its database for this page. It never throws,
 * and takes two seconds at most.
 *
 * Leave the page only after that: Safari forgets a deletion that still has to wait for another tab.
 */
export async function deleteAccountDatabase(account: string): Promise<void> {
  closeAccountDatabase(account);
  try {
    await Promise.race([
      deleteDB(nameOf(account)),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);
  } catch {
    // IndexedDB doesn't work, so there is nothing to delete.
  }
}
