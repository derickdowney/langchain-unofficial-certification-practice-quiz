/** Somebody who is signed in. */
export interface Account {
  /** WorkOS's ID of the user. */
  id: string;
  /** Personal data: it's on the page and in this browser, but never in a trace. */
  email: string;
}

const KEY = "account";

/** Who this browser remembers, in its `localStorage`. `null` if nobody is signed in. */
export function readAccount(): Account | null {
  try {
    const { id, email } = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return typeof id === "string" && typeof email === "string"
      ? { id, email }
      : null;
  } catch {
    return null; // Storage is blocked, or it has something else in this place.
  }
}

/** Remembers who is signed in, and `null` forgets them. The other tabs get a `storage` event. */
export function saveAccount(account: Account | null): void {
  try {
    if (account === null) {
      localStorage.removeItem(KEY);
    } else {
      localStorage.setItem(KEY, JSON.stringify(account));
    }
  } catch {
    // Storage is blocked, so each page load has to ask the server first.
  }
}
