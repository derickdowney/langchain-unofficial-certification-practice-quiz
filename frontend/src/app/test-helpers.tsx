// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { createBrowserRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { routes } from "@/app/routes";
import { SigningIn } from "@/features/sign_in/SigningIn";
import { followAccount } from "@/features/take_quiz/followAccount";
import { startQuiz, toAttempt, type Quiz } from "@/features/take_quiz/logic";
import { readQuiz } from "@/features/take_quiz/store";
import { AccountProvider } from "@/shared/account/AccountProvider";
import { setFullAccount } from "@/shared/account/fullAccount";
import { inTurn } from "@/shared/account/send";
import { FakeServer } from "@/shared/account/test-helpers";
import { LoadHistory } from "@/shared/attempts/LoadHistory";
import { saveAttempt } from "@/shared/attempts/store";
import { withDatabase, type Owner } from "@/shared/database";
import { BANK_FORMAT, type QuestionBank } from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS, type QuizMode } from "@/shared/quiz_settings";

// The whole site, for the tests of who is signed in, and of whose quizzes the pages show.

export const ADA = { id: "user_ada", email: "ada@example.com" };
export const BOB = { id: "user_bob", email: "bob@example.com" };

export const TIME = "2026-12-16T21:43:42.000Z";

/** "True" is the right answer to both questions. */
export const bank: QuestionBank = {
  format: BANK_FORMAT,
  version: "a",
  topics: [["Course"]],
  questions: ["one", "two"].map((id, i) => ({
    id,
    revision_id: i + 1,
    type: "true_false",
    section: "build",
    topic: ["Course"],
    prompt: `Is ${id} a number?`,
    choices: [
      { id: 0, text: "True", correct: true },
      { id: 1, text: "False", correct: false },
    ],
    tags: [],
  })),
};

/** A quiz of both questions, with right answers to the first ones. */
export function quiz(mode: QuizMode, answered: number, id: string): Quiz {
  const { questions } = bank;
  const request = { mode, bank, settings: DEFAULT_SETTINGS, questions };
  return {
    ...startQuiz(id, TIME, request),
    answers: Array<number[]>(answered).fill([0]),
    position: answered,
  };
}

/** The server of the test. It has the bank from above. Nobody is signed in, and no account has a quiz. */
export let server: FakeServer;

/** A finished quiz is in this history. That of an account is on the server too, and has been loaded before. */
export async function saveFinishedQuiz(
  owner: Owner,
  mode: QuizMode = "practice",
) {
  const attempt = toAttempt(quiz(mode, 2, `${mode} of ${owner}`), TIME);
  await saveAttempt(owner, attempt, bank.questions);
  if (owner !== null) {
    server.quizzes.set(attempt.id, attempt);
    await withDatabase(owner, (db) => db.put("loaded", true, "attempts"));
  }
}

let router: ReturnType<typeof createBrowserRouter> | undefined;
let client: QueryClient | undefined;

/** Waits until the site has everything that it asks for. One answer can lead to the next request, so it looks twice. */
export async function everythingLoaded() {
  do {
    await waitFor(() => expect(client?.isFetching()).toBe(0));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  } while (client?.isFetching());
}

const holding: (() => void)[] = [];

/**
 * For an answer of the server that waits for `held`, until the test calls `release`. The end of the test does that
 * too: a request that never ends would keep every later one waiting.
 */
export function hold() {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  holding.push(release);
  return { held, release };
}

/** Each test file calls this once, at its top. Every test then starts in an empty browser. */
export function startEachTestAfresh() {
  beforeEach(() => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    localStorage.clear();
    setFullAccount(null);
    server = new FakeServer(null);
    server.bank = bank;
  });

  afterEach(async () => {
    cleanup();
    router?.dispose();
    window.history.replaceState(null, "", "/");
    // What the page has begun goes on without it. In the next test, it would write to that one's database, and ask
    // its server.
    holding.splice(0).forEach((release) => release());
    await readQuiz(null, "practice");
    await waitFor(() => expect(client?.isFetching() ?? 0).toBe(0));
    await inTurn(async () => {});
  });
}

/** Opens the site at this address. A second call is a new page load. `answer` can answer a request in place of `server`. */
export function openSite(
  address: string,
  answer: (
    path: string,
    init?: RequestInit,
  ) => Response | Promise<Response> = server.fetch,
): void {
  cleanup();
  router?.dispose();
  window.history.replaceState(null, "", address);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string, init?: RequestInit) => answer(path, init)),
  );
  router = createBrowserRouter(routes);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <AccountProvider fallback={<SigningIn />}>
        <LoadHistory follow={followAccount}>
          <RouterProvider router={router} />
        </LoadHistory>
      </AccountProvider>
    </QueryClientProvider>,
  );
}
