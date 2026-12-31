import { saveDeclinedMove } from "@/shared/account/declinedMove";
import { saveAccount } from "@/shared/account/store";
import { deleteAccountDatabase } from "@/shared/database";

/**
 * For a page of an account that was deleted, here or on another device: nothing of it stays in this browser. The
 * start page then says what has happened (`DeletedNotice`).
 *
 * This never ends. So whoever waits for it leaves the page as it is, until the next one is there.
 */
export async function leaveDeletedAccount(account: string): Promise<never> {
  saveAccount(null); // The other tabs load themselves again.
  saveDeclinedMove(account, false);
  await deleteAccountDatabase(account);
  // Another page load, so that nothing of it stays on the screen or in memory either.
  window.location.replace("/?account=deleted");
  return new Promise(() => {});
}
