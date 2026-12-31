/** The browser's copy of the question bank, in IndexedDB. */
import { withDatabase } from "@/shared/database";
import { BANK_FORMAT, type QuestionBank } from "@/shared/question_bank/bank";

// `null` is the browser's own database. Every account uses the copy there, so it's downloaded only once.

export interface StoredBank {
  bank: QuestionBank;
  /** Exactly as the server sent it, because a proxy may have added `W/`. */
  etag: string | null;
}

/** Another version of the app may have written it, so only the format is trusted. */
function isReadable(stored: unknown): stored is StoredBank {
  const bank = (stored as Partial<StoredBank> | undefined)?.bank;
  return typeof bank === "object" && bank?.format === BANK_FORMAT;
}

/** Gives `null` when there is no copy this code can read, or when IndexedDB doesn't work. */
export async function readStoredBank(): Promise<StoredBank | null> {
  try {
    const stored = await withDatabase(null, (db) => db.get("bank", "current"));
    return isReadable(stored) ? stored : null;
  } catch {
    return null;
  }
}

export async function saveBank(stored: StoredBank): Promise<void> {
  try {
    await withDatabase(null, (db) => db.put("bank", stored, "current"));
  } catch {
    // The app works without a copy. The next visit downloads the bank again.
  }
}
