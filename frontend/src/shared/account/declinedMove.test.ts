import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  hasDeclinedMove,
  saveDeclinedMove,
} from "@/shared/account/declinedMove";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

test("a No is remembered for each account, until the visitor changes their mind", () => {
  expect(hasDeclinedMove("ada")).toBe(false);
  saveDeclinedMove("ada", true);
  saveDeclinedMove("bob", true);
  expect(["ada", "bob", "eve"].map(hasDeclinedMove)).toEqual([
    true,
    true,
    false,
  ]);

  saveDeclinedMove("ada", false);
  expect(["ada", "bob"].map(hasDeclinedMove)).toEqual([false, true]);
});

test("a Yes leaves nothing behind", () => {
  saveDeclinedMove("ada", false);
  expect(localStorage).toHaveLength(0);
});

test.each(["no JSON", "null", '{"ada":true}', '"ada"'])(
  "something else in this place counts as no answer: %s",
  (text) => {
    saveDeclinedMove("ada", true);
    localStorage.setItem(localStorage.key(0)!, text);
    expect(hasDeclinedMove("ada")).toBe(false);
    saveDeclinedMove("ada", true);
    expect(hasDeclinedMove("ada")).toBe(true);
  },
);

test("blocked storage throws nothing", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("blocked", "SecurityError");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("blocked", "SecurityError");
  });
  saveDeclinedMove("ada", true);
  expect(hasDeclinedMove("ada")).toBe(false);
});
