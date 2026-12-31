import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { hasSaidNo, saveAnswer } from "@/features/import_local_history/store";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

test("a No is remembered for each account, until the visitor changes their mind", () => {
  expect(hasSaidNo("ada")).toBe(false);
  saveAnswer("ada", true);
  saveAnswer("bob", true);
  expect(["ada", "bob", "eve"].map(hasSaidNo)).toEqual([true, true, false]);

  saveAnswer("ada", false);
  expect(["ada", "bob"].map(hasSaidNo)).toEqual([false, true]);
});

test("a Yes leaves nothing behind", () => {
  saveAnswer("ada", false);
  expect(localStorage).toHaveLength(0);
});

test.each(["no JSON", "null", '{"ada":true}', '"ada"'])(
  "something else in this place counts as no answer: %s",
  (text) => {
    saveAnswer("ada", true);
    localStorage.setItem(localStorage.key(0)!, text);
    expect(hasSaidNo("ada")).toBe(false);
    saveAnswer("ada", true);
    expect(hasSaidNo("ada")).toBe(true);
  },
);

test("blocked storage throws nothing", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("blocked", "SecurityError");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("blocked", "SecurityError");
  });
  saveAnswer("ada", true);
  expect(hasSaidNo("ada")).toBe(false);
});
