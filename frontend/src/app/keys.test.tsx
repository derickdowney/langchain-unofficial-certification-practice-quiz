// Taking a quiz is for the keyboard, and everything else for the mouse (plan/spec/quiz-modes.md).
import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import { routes } from "@/app/routes";
import { startQuiz, toAttempt, type Quiz } from "@/features/take_quiz/logic";
import { readQuiz, writeQuiz } from "@/features/take_quiz/store";
import type { Account } from "@/shared/account/store";
import { AccountContext } from "@/shared/account/useAccount";
import { saveAttempt } from "@/shared/attempts/store";
import { withDatabase } from "@/shared/database";
import { BANK_FORMAT, type QuestionBank } from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS, type QuizMode } from "@/shared/quiz_settings";
import { useShortcuts } from "@/shared/ui/useShortcuts";

// The real one, watched, so that a test can hold back its answer.
vi.mock(import("@/features/take_quiz/store"), async (original) => {
  const actual = await original();
  return { ...actual, readQuiz: vi.fn(actual.readQuiz) };
});

const TIME = "2026-12-16T21:43:42.000Z";
const ADA = { id: "user_ada", email: "ada@example.com" };

const bank: QuestionBank = {
  format: BANK_FORMAT,
  version: "a",
  topics: [["Course"]],
  questions: ["one", "two"].map((id, i) => ({
    id,
    revision_id: i,
    type: "true_false",
    section: "build",
    topic: ["Course"],
    prompt: id,
    choices: [
      { id: 0, text: "True", correct: true },
      { id: 1, text: "False", correct: false },
    ],
    explanation: "It just is.",
    tags: ["cli"],
  })),
};

/** A quiz whose first questions have this answer. */
function quiz(mode: QuizMode, answered: number, answer = 0): Quiz {
  const { questions } = bank;
  const request = { mode, bank, settings: DEFAULT_SETTINGS, questions };
  return {
    ...startQuiz(mode, TIME, request),
    answers: Array<number[]>(answered).fill([answer]),
    position: answered,
  };
}

beforeEach(async () => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // An empty database for each test.
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(bank)),
  );
  // An exam that has won every star, and then a practice quiz that was all wrong. So each page has all it can.
  for (const [finished, time] of [
    [quiz("exam", 2), TIME],
    [quiz("practice", 2, 1), "2026-12-17T21:43:42.000Z"],
  ] as const) {
    await saveAttempt(ADA.id, toAttempt(finished, time), bank.questions);
  }
  await withDatabase(ADA.id, (db) => db.put("loaded", true, "attempts"));
});

/** Unless a test says otherwise, somebody is signed in, so that each page has all it can. Their history has been loaded. */
function open(
  path: string,
  client = new QueryClient(),
  account: Account | null = ADA,
) {
  renderHook(useShortcuts); // As App does.
  client.setQueryData(["history", ADA.id], true);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={client}>
      <AccountContext value={account}>
        <RouterProvider router={router} />
      </AccountContext>
    </QueryClientProvider>,
  );
  return router;
}

/** The text of each control that has a key, and of each key that is anywhere else. */
const withKey = () =>
  [
    ...document.querySelectorAll(
      "[aria-keyshortcuts], :not([aria-keyshortcuts]) > kbd",
    ),
  ].map(({ textContent }) => textContent);

/** Presses each key of a quiz but Enter, and expects that nothing happens. */
async function expectNoKeys() {
  const before = document.body.innerHTML;
  await userEvent.keyboard("123456789e {ArrowLeft}{ArrowRight}");
  expect(document.body.innerHTML).toBe(before);
}

test("the start page has only one key, Enter for Start quiz", async () => {
  const user = userEvent.setup();
  await writeQuiz(ADA.id, quiz("exam", 1));
  await writeQuiz(ADA.id, quiz("practice", 1));
  const router = open("/");
  await screen.findByRole("link", { name: "Your progress" });
  await screen.findByRole("button", { name: "Sign out" });
  await screen.findByRole("group", { name: "Mode" });
  expect(screen.getAllByRole("link", { name: /^Continue/ })).toHaveLength(2);
  const start = screen.getByRole("button", { name: "Start quiz" });
  expect(start.querySelector("kbd")).toBeVisible();
  expect(withKey()).toEqual(["Start quiz"]);
  await expectNoKeys();

  await user.click(screen.getByText(/^Practice options/));
  await user.click(screen.getByRole("button", { name: "Expand all" }));
  expect(withKey()).toEqual(["Start quiz"]);
  await expectNoKeys();

  await user.click(screen.getByRole("radio", { name: /^Exam Mode/ }));
  await user.click(screen.getByText(/^Exam topics/));
  await user.click(screen.getByRole("checkbox", { name: "Minigame" }));
  expect(withKey()).toEqual(["Start quiz"]);
  screen.getByRole<HTMLInputElement>("checkbox", { checked: true }).blur();
  await expectNoKeys();

  await user.keyboard("{Enter}");
  expect(router.state.location.pathname).toBe("/game");
  expect(withKey()).toEqual(["Jump"]);
});

test("Enter starts no quiz before the unfinished ones are read, which it could replace without asking", async () => {
  const user = userEvent.setup();
  let answer: (saved: Quiz | null) => void = () => {};
  const held = new Promise<Quiz | null>((resolve) => (answer = resolve));
  vi.mocked(readQuiz).mockReturnValueOnce(held);
  const client = new QueryClient();
  const router = open("/", client);
  await vi.waitFor(() =>
    expect(client.getQueryState(["question-bank", "latest"])?.status).toBe(
      "success",
    ),
  );
  await screen.findByText("Loading the questions…");
  await user.keyboard("{Enter}");
  expect(router.state.location.pathname).toBe("/");

  answer(null);
  await screen.findByRole("button", { name: "Start quiz" });
  await user.keyboard("{Enter}");
  await vi.waitFor(() => expect(router.state.location.pathname).toBe("/quiz"));
});

test.each([
  { name: "the results of an exam", path: "/exam" },
  { name: "a quiz in the history", path: "/history/practice" },
])("$name have no keys, also when they're open", async ({ path }) => {
  const user = userEvent.setup();
  await writeQuiz(ADA.id, quiz("exam", 2, 1));
  open(path);
  await screen.findByRole("heading", { name: "Your results" });
  await user.click(screen.getByText("Review Results"));
  await user.click(screen.getByText("one"));
  await screen.findAllByText("It just is.");
  expect(screen.getByRole("button", { name: "Collapse all" })).toBeVisible();
  expect(screen.getByRole("checkbox")).toBeVisible();

  expect(withKey()).toEqual([]);
  await expectNoKeys();
});

test("the results of a practice quiz only have the quiz's own way back", async () => {
  await writeQuiz(ADA.id, quiz("practice", 2));
  open("/quiz");
  await screen.findByRole("heading", { name: "Your results" });

  expect(withKey()).toEqual(["Back to question 2"]);
  await userEvent.keyboard("{ArrowLeft}");
  expect(
    screen.getByRole("heading", { name: "Question 2 of 2" }),
  ).toBeVisible();
});

test.each([
  { path: "/history", ready: "Clear history" },
  { path: "/history/nope", ready: "Your history" },
  { path: "/progress", ready: "Practice quiz" },
  { path: "/about", ready: /^Your 2 quizzes/ },
])("$path has no keys", async ({ path, ready }) => {
  open(path);
  await screen.findByText(ready);

  expect(withKey()).toEqual([]);
  await expectNoKeys();
});

test.each([
  { path: "/", keys: ["Start quiz"] },
  { path: "/history", keys: [] },
])("the way to sign in has no key on $path", async ({ path, keys }) => {
  const finished = quiz("practice", 2);
  await saveAttempt(null, toAttempt(finished, TIME), bank.questions);
  open(path, undefined, null);
  await screen.findByRole("link", { name: "Sign in" });

  expect(withKey()).toEqual(keys);
  await expectNoKeys();
});

test.each<[QuizMode, string]>([
  ["practice", "/quiz"],
  ["exam", "/exam"],
])(
  "every control of a question shows its key, but not the link that leads away from it (%s)",
  async (mode, path) => {
    const user = userEvent.setup();
    await writeQuiz(ADA.id, quiz(mode, 1));
    open(path);
    await screen.findByRole("heading", { name: "Question 2 of 2" });
    const without = () =>
      [...document.querySelectorAll("main :is(a, button, summary)")]
        .filter(
          (control) =>
            !control.matches("[aria-keyshortcuts]") ||
            !control.querySelector("kbd"),
        )
        .map(({ textContent }) => textContent);
    const away = ["Suggest a change to this question"];

    expect(without()).toEqual(away);
    await user.keyboard("1");
    expect(screen.getByRole("button", { name: "See results" })).toBeVisible();
    expect(without()).toEqual(away);
  },
);
