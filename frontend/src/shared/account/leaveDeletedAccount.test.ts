import "fake-indexeddb/auto";
import { expect, test, vi } from "vitest";
import {
  hasDeclinedMove,
  saveDeclinedMove,
} from "@/shared/account/declinedMove";
import { leaveDeletedAccount } from "@/shared/account/leaveDeletedAccount";
import { readAccount, saveAccount } from "@/shared/account/store";
import { withDatabase } from "@/shared/database";

test("nothing of the account stays in this browser, and everything else does", async () => {
  for (const owner of [null, "user_ada", "user_bob"]) {
    await withDatabase(owner, (db) => db.put("attempts", {}, "quiz"));
  }
  localStorage.setItem("theme", "dark");
  saveAccount({ id: "user_ada", email: "ada@example.com" });
  saveDeclinedMove("user_ada", true);
  saveDeclinedMove("user_bob", true);
  const databases = async () =>
    (await indexedDB.databases()).map(({ name }) => name).toSorted();
  let atTheEnd: unknown;
  // jsdom can't open another page, so `location` is a copy.
  const replace = vi.fn(() => (atTheEnd = databases()));
  vi.stubGlobal("location", { ...window.location, replace });

  void leaveDeletedAccount("user_ada");

  await vi.waitFor(() =>
    expect(replace).toHaveBeenCalledExactlyOnceWith("/?account=deleted"),
  );
  // It's gone before the page is, or Safari wouldn't delete it.
  expect(await atTheEnd).toEqual(["langchain-quiz", "langchain-quiz user_bob"]);
  expect(readAccount()).toBeNull();
  expect(["user_ada", "user_bob"].map(hasDeclinedMove)).toEqual([false, true]);
  expect(JSON.stringify({ ...localStorage })).not.toContain("ada");
  expect(localStorage.getItem("theme")).toBe("dark");
});
