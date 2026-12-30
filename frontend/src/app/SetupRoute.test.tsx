// Who is signed in, on the start page.
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import {
  ADA,
  bank,
  BOB,
  openSite,
  saveFinishedQuiz,
  startEachTestAfresh,
} from "@/app/test-helpers";
import { saveAccount } from "@/shared/account/store";
import { SITE_NAME } from "@/shared/disclaimer";
import { saveBank } from "@/shared/question_bank/store";

const FAILED = "Signing in didn't work. Please try again.";

startEachTestAfresh();

/** What is in the row below "Start quiz". Without a row, it's `null`. */
const row = () => {
  const start = screen.getByRole("button", { name: "Start quiz" });
  const below = start.parentElement!.nextElementSibling;
  return below && [...below.childNodes].map(({ textContent }) => textContent);
};

test.each([
  ["nothing for a new visitor", false, null, null],
  ["the history", true, null, ["Your history", "Your progress"]],
  ["the way to sign out, without a history", false, ADA, ["Sign out"]],
  [
    "the way to sign out, after the history",
    true,
    ADA,
    ["Your history", "Your progress", "Sign out"],
  ],
])("below Start quiz is %s", async (_, history, account, expected) => {
  if (history) await saveFinishedQuiz(account?.id ?? null);
  saveAccount(account);
  const client = openSite("/", (path) =>
    Response.json(path === "/api/me" ? { user: account } : bank),
  );
  await screen.findByRole("button", { name: "Start quiz" });
  await waitFor(() => expect(client.isFetching()).toBe(0)); // Everything has been read.

  await waitFor(() => expect(row()).toEqual(expected));
});

test("right after signing in, it only says so until the server has answered", async () => {
  let respond: (response: Response) => void = () => {};
  openSite("/?sign-in=done", (path) =>
    path === "/api/me"
      ? new Promise<Response>((resolve) => (respond = resolve))
      : Response.json(bank),
  );
  expect(await screen.findByText("Signing you in…")).toBeVisible();
  expect(screen.getByRole("heading", { name: SITE_NAME })).toBeVisible();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();

  respond(Response.json({ user: ADA }));

  await screen.findByRole("button", { name: "Start quiz" });
  await waitFor(() => expect(row()).toEqual(["Sign out"]));
  expect(screen.queryByText("Signing you in…")).not.toBeInTheDocument();
  expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
  expect(window.location.search).toBe("");
});

test("if the server then doesn't know the visitor, it says that signing in didn't work", async () => {
  openSite("/?sign-in=done", (path) =>
    Response.json(path === "/api/me" ? { user: null } : bank),
  );
  await screen.findByRole("button", { name: "Start quiz" });

  expect(await screen.findByText(FAILED)).toBeVisible();
  expect(row()).toBeNull();
});

test("signing out on the same page doesn't say that signing in didn't work", async () => {
  const user = userEvent.setup();
  openSite("/?sign-in=done", (path) =>
    path === "/api/sign-out"
      ? Response.json({ url: "https://workos.example/logout" })
      : Response.json(path === "/api/me" ? { user: BOB } : bank),
  );
  const button = await screen.findByRole("button", { name: "Sign out" });
  const assign = vi.fn();
  vi.stubGlobal("location", { ...window.location, assign });

  await user.click(button);

  await waitFor(() => expect(assign).toHaveBeenCalledOnce());
  await waitFor(() => expect(row()).toEqual(["Signing out…"]));
  expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
});

test("while the server is down, a visitor is still signed in, and can take a quiz", async () => {
  const user = userEvent.setup();
  await saveBank({ bank, etag: null });
  saveAccount(ADA);
  openSite("/", () => Promise.reject(new TypeError("no network")));

  expect(await screen.findByRole("button", { name: "Sign out" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Start quiz" }));
  await user.click(await screen.findByRole("button", { name: "True" }));
  await user.click(screen.getByRole("button", { name: "Next question" }));
  await user.click(screen.getByRole("button", { name: "True" }));
  await user.click(screen.getByRole("button", { name: "See results" }));
  await user.click(
    await screen.findByRole("link", { name: "Back to the start" }),
  );

  await waitFor(() =>
    expect(row()).toEqual(["Your history", "Your progress", "Sign out"]),
  );
});
