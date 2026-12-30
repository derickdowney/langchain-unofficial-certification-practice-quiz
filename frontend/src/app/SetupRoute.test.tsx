// Who is signed in, on the start page.
import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { createBrowserRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { routes } from "@/app/routes";
import { startQuiz, toAttempt } from "@/features/take_quiz/logic";
import { AccountProvider } from "@/shared/account/AccountProvider";
import { saveAccount } from "@/shared/account/store";
import { saveAttempt } from "@/shared/attempts/store";
import { BANK_FORMAT, type QuestionBank } from "@/shared/question_bank/bank";
import { saveBank } from "@/shared/question_bank/store";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";

const ADA = { id: "user_ada", email: "ada@example.com" };
const TIME = "2026-12-16T21:43:42.000Z";
const FAILED = "Signing in didn't work. Please try again.";

const bank: QuestionBank = {
  format: BANK_FORMAT,
  version: "a",
  topics: [["Course"]],
  questions: [
    {
      id: "one",
      revision_id: 1,
      type: "true_false",
      section: "build",
      topic: ["Course"],
      prompt: "True?",
      choices: [
        { id: 0, text: "True", correct: true },
        { id: 1, text: "False", correct: false },
      ],
      tags: [],
    },
  ],
};

let router: ReturnType<typeof createBrowserRouter>;

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // An empty database for each test.
  localStorage.clear();
});

afterEach(() => {
  router.dispose();
  window.history.replaceState(null, "", "/");
});

/** Opens the site at this address, with the server's answer to each request. It gives the app's queries. */
function openSite(
  address: string,
  answer: (path: string) => Response | Promise<Response>,
) {
  window.history.replaceState(null, "", address);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string) => answer(path)),
  );
  router = createBrowserRouter(routes);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <AccountProvider>
        <RouterProvider router={router} />
      </AccountProvider>
    </QueryClientProvider>,
  );
  return client;
}

/** A finished quiz is in the history. */
async function saveFinishedQuiz() {
  const { questions } = bank;
  const request = { bank, questions, settings: DEFAULT_SETTINGS };
  const quiz = startQuiz("quiz", TIME, { ...request, mode: "practice" });
  const finished = { ...quiz, answers: [[0]], position: 1 };
  await saveAttempt(toAttempt(finished, TIME), questions);
}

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
  if (history) await saveFinishedQuiz();
  saveAccount(account);
  const client = openSite("/", (path) =>
    Response.json(path === "/api/me" ? { user: account } : bank),
  );
  await screen.findByRole("button", { name: "Start quiz" });
  await waitFor(() => expect(client.isFetching()).toBe(0)); // Everything has been read.

  await waitFor(() => expect(row()).toEqual(expected));
});

test("right after signing in, it says so until the server has answered", async () => {
  let respond: (response: Response) => void = () => {};
  openSite("/?sign-in=done", (path) =>
    path === "/api/me"
      ? new Promise<Response>((resolve) => (respond = resolve))
      : Response.json(bank),
  );
  await screen.findByRole("button", { name: "Start quiz" });
  await waitFor(() => expect(row()).toEqual(["Signing you in…"]));
  expect(window.location.search).toBe("");

  respond(Response.json({ user: ADA }));

  await waitFor(() => expect(row()).toEqual(["Sign out"]));
  expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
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
      : Response.json(path === "/api/me" ? { user: ADA } : bank),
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
  await user.click(screen.getByRole("button", { name: "See results" }));
  await user.click(
    await screen.findByRole("link", { name: "Back to the start" }),
  );

  await waitFor(() =>
    expect(row()).toEqual(["Your history", "Your progress", "Sign out"]),
  );
});
