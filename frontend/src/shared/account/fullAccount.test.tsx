import { act, renderHook } from "@testing-library/react";
import { expect, test } from "vitest";
import { setFullAccount, useIsFull } from "@/shared/account/fullAccount";
import type { Account } from "@/shared/account/store";
import { AccountContext } from "@/shared/account/useAccount";

const signedInAs = (account: Account | null) =>
  renderHook(useIsFull, {
    wrapper: ({ children }) => (
      <AccountContext value={account}>{children}</AccountContext>
    ),
  }).result;

test("an open page learns at once that its account is full, but not that somebody else's is", () => {
  const ada = signedInAs({ id: "user_ada", email: "ada@example.com" });
  const bob = signedInAs({ id: "user_bob", email: "bob@example.com" });
  const nobody = signedInAs(null);
  const all = () => [ada, bob, nobody].map(({ current }) => current);
  expect(all()).toEqual([false, false, false]);

  act(() => setFullAccount("user_ada"));
  expect(all()).toEqual([true, false, false]);

  act(() => setFullAccount(null));
  expect(all()).toEqual([false, false, false]);
});
