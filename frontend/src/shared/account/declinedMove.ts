/**
 * The accounts that have left the browser's own quizzes where they are, in `localStorage`. So the app asks each of
 * them only once, also after signing out and in again (`import_local_history`). It's the only thing of an account
 * that stays by then, and just its ID. When the account is deleted, that goes too.
 */
const KEY = "local-history-stays";

function read(): string[] {
  try {
    const accounts: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(accounts) ? accounts : [];
  } catch {
    return []; // Storage is blocked, or it has something else in this place.
  }
}

export function hasDeclinedMove(account: string): boolean {
  return read().includes(account);
}

/** Remembers a "No", or forgets an earlier one. */
export function saveDeclinedMove(account: string, declined: boolean): void {
  if (declined === hasDeclinedMove(account)) {
    return;
  }
  const others = read().filter((id) => id !== account);
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify(declined ? [...others, account] : others),
    );
  } catch {
    // Storage is blocked, so the app asks again.
  }
}
