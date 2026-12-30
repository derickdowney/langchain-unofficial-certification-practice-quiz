import { act, render, screen } from "@testing-library/react";
import { createBrowserRouter, RouterProvider } from "react-router";
import { afterEach, expect, test } from "vitest";
import { SignInNotice } from "@/features/sign_in/SignInNotice";
import type { Account } from "@/shared/account/store";
import { AccountContext } from "@/shared/account/useAccount";

const ADA = { id: "user_ada", email: "ada@example.com" };
const NOTICE = "Signing in didn't work. Please try again.";

let router: ReturnType<typeof createBrowserRouter>;

afterEach(() => {
  router.dispose();
  window.history.replaceState(null, "", "/");
});

/** The site is opened at this address. */
function open(address: string, account: Account | null | undefined) {
  window.history.replaceState(null, "", address);
  router = createBrowserRouter([
    { path: "/", element: <SignInNotice /> },
    { path: "/about", element: <p>About this site</p> },
  ]);
  render(
    <AccountContext value={account}>
      <RouterProvider router={router} />
    </AccountContext>,
  );
}

test.each<[string, string, Account | null | undefined, boolean]>([
  ["nothing has happened", "/", null, false],
  ["it failed", "/?sign-in=failed", null, true],
  ["the server doesn't know the visitor", "/?sign-in=done", null, true],
  ["the server hasn't answered yet", "/?sign-in=done", undefined, false],
  ["it worked", "/?sign-in=done", ADA, false],
  ["it failed, but they're still signed in", "/?sign-in=failed", ADA, false],
])(
  "says that signing in didn't work, if nobody is signed in afterwards (%s)",
  (_, address, account, shown) => {
    open(address, account);

    expect(screen.queryAllByText(NOTICE)).toHaveLength(shown ? 1 : 0);
    expect(window.location.search).toBe("");
  },
);

test("says it once: not after a reload, and not on the way back from another page", async () => {
  open("/?sign-in=failed", null);
  expect(screen.getByRole("alert")).toHaveTextContent(NOTICE);
  expect(window.location.href).toMatch(/\/$/); // What a reload would open.

  await act(() => router.navigate("/about"));
  await act(() => router.navigate(-1));

  expect(router.state.location.pathname).toBe("/");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
