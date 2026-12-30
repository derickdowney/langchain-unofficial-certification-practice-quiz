// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { createBrowserRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, vi } from "vitest";
import { routes } from "@/app/routes";
import { SigningIn } from "@/features/sign_in/SigningIn";
import { startQuiz, toAttempt, type Quiz } from "@/features/take_quiz/logic";
import { readQuiz } from "@/features/take_quiz/store";
import { AccountProvider } from "@/shared/account/AccountProvider";
import { saveAttempt } from "@/shared/attempts/store";
import type { Owner } from "@/shared/database";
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

/** A finished quiz is in this history. */
export const saveFinishedQuiz = (owner: Owner, mode: QuizMode = "practice") =>
  saveAttempt(
    owner,
    toAttempt(quiz(mode, 2, `${mode} of ${owner}`), TIME),
    bank.questions,
  );

let router: ReturnType<typeof createBrowserRouter> | undefined;

/** Each test file calls this once, at its top. Every test then starts in an empty browser. */
export function startEachTestAfresh() {
  beforeEach(() => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    localStorage.clear();
  });

  afterEach(async () => {
    router?.dispose();
    window.history.replaceState(null, "", "/");
    await readQuiz(null, "practice"); // Waits for the last write, so it can't land in the next test's database.
  });
}

/**
 * Opens the site at this address, with the server's answer to each request. A second call is a new page load.
 * It gives the app's queries.
 */
export function openSite(
  address: string,
  answer: (path: string, init?: RequestInit) => Response | Promise<Response>,
): QueryClient {
  cleanup();
  router?.dispose();
  window.history.replaceState(null, "", address);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string, init?: RequestInit) => answer(path, init)),
  );
  router = createBrowserRouter(routes);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <AccountProvider fallback={<SigningIn />}>
        <RouterProvider router={router} />
      </AccountProvider>
    </QueryClientProvider>,
  );
  return client;
}
