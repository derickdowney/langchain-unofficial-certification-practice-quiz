import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readAccount, saveAccount } from "@/shared/account/store";

const ADA = { id: "user_ada", email: "ada@example.com" };

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

test("remembers an account until it's forgotten", () => {
  expect(readAccount()).toBeNull();

  saveAccount(ADA);
  expect(readAccount()).toEqual(ADA);

  saveAccount(null);
  expect(readAccount()).toBeNull();
  expect(localStorage).toHaveLength(0);
});

test.each(["yes", "null", '"Ada"', "{}", '{"id":1,"email":"ada@example.com"}'])(
  "ignores what isn't an account: %s",
  (text) => {
    localStorage.setItem("account", text);

    expect(readAccount()).toBeNull();
  },
);

test("without storage, nobody is remembered, and nothing breaks", () => {
  const blocked = () => {
    throw new DOMException("blocked", "SecurityError");
  };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(blocked);

  expect(() => saveAccount(ADA)).not.toThrow();
  expect(readAccount()).toBeNull();
  expect(() => saveAccount(null)).not.toThrow();
});
