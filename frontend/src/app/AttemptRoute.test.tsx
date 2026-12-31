import "fake-indexeddb/auto";
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { routes } from "@/app/routes";
import type { Attempt } from "@/shared/attempts/attempt";
import { saveAttempt } from "@/shared/attempts/store";
import {
  BANK_FORMAT,
  type BankQuestion,
  type QuestionBank,
} from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS, type QuizMode } from "@/shared/quiz_settings";

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // An empty database for each test.
});

afterEach(() => {
  onlineManager.setOnline(true);
});

function question(id: string, revision_id: number, topic: string) {
  return {
    id,
    revision_id,
    type: "single_choice",
    section: "deploy",
    topic: ["Course", topic],
    prompt: `The question ${id}`,
    choices: [
      { id: 0, text: "Right", correct: true },
      { id: 1, text: "Wrong", correct: false },
      { id: 2, text: "Also wrong", correct: false },
    ],
    tags: [],
  } satisfies BankQuestion;
}

const QUESTIONS = [question("one", 11, "Old name"), question("two", 12, "MCP")];

function attempt(mode: QuizMode): Attempt {
  return {
    id: mode,
    mode,
    settings:
      mode === "exam"
        ? null
        : { ...DEFAULT_SETTINGS, topics: [["Course", "MCP"], ["Course"]] },
    bank_version: "a",
    started_at: "2026-12-16T21:43:42.000Z",
    finished_at: "2026-12-16T21:50:00.000Z",
    answers: QUESTIONS.map(({ id, revision_id }, i) => ({
      question_id: id,
      revision_id,
      choice_order: [2, 0, 1],
      selected: [i],
      correct: i === 0,
    })),
  };
}

/** The bank as it is now: the first question is gone, and so is its topic. */
const BANK: QuestionBank = {
  format: BANK_FORMAT,
  version: "b",
  topics: [["Course"], ["Course", "New name"], ["Course", "MCP"]],
  questions: [{ ...QUESTIONS[1], revision_id: 13, prompt: "A new wording" }],
};

async function open(path: string, answer: () => Promise<Response>) {
  vi.stubGlobal("fetch", vi.fn(answer));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider
        router={createMemoryRouter(routes, { initialEntries: [path] })}
      />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const wayBack = () => screen.getByRole("link", { name: /your history$/i });
/** The topics in the review. */
const topics = () =>
  screen
    .getAllByText(/^(MCP|Old name)/, { selector: "summary" })
    .map((line) => line.textContent);

test("a quiz from the history shows its results as they were, though the questions have changed since", async () => {
  await saveAttempt(null, attempt("exam"), QUESTIONS);
  const user = await open("/history/exam", async () => Response.json(BANK));

  expect(
    await screen.findByRole("heading", { name: "Your results" }),
  ).toHaveFocus();
  expect(screen.getByText(/^Exam/).querySelector("time")).toHaveAttribute(
    "datetime",
    "2026-12-16T21:50:00.000Z",
  );
  expect(screen.getByText("Your score: 50%")).toBeVisible();
  const table = screen.getByRole("table", { name: "Score per Topic" });
  const rows = () =>
    within(table)
      .getAllByRole("row")
      .map((row) => row.textContent);
  await vi.waitFor(() =>
    expect(rows()).toEqual([
      "MCP0 of 1✗ 0%", // First, as in the bank, although it was asked last.
      "Old name1 of 1", // With a star.
    ]),
  );

  await user.click(screen.getByText("Review Results"));
  expect(topics()).toEqual(["MCP 0 of 1 ✗ 0%", "Old name 1 of 1 "]);
  const [two, one] = screen.getAllByRole("article");
  expect(one).toHaveTextContent("The question one");
  expect(two).toHaveTextContent("The question two");
  expect(
    within(two)
      .getAllByRole("listitem")
      .map((choice) => choice.textContent),
  ).toEqual([
    "Also wrong",
    "RightCorrect answer you missed",
    "WrongYour answer: incorrect",
  ]);

  await user.click(wayBack());
  expect(screen.getByRole("heading", { name: "Your history" })).toBeVisible();
});

test("a quiz from before there were explanations shows those that its questions have now", async () => {
  const [one, two] = QUESTIONS;
  await saveAttempt(null, attempt("exam"), QUESTIONS);
  const user = await open("/history/exam", async () =>
    Response.json({
      ...BANK,
      questions: [
        { ...one, explanation: "Why it's one.", sources: ["[Page 1](/1)"] },
        // Its new explanation may not fit what the visitor saw.
        { ...two, prompt: "A new wording", explanation: "Why it's new." },
      ],
    }),
  );
  await screen.findByRole("heading", { name: "Your results" });
  await user.click(screen.getByText("Review Results"));

  await user.click(screen.getByText("The question one"));
  await user.click(await screen.findByText("Explanation"));
  expect(screen.getByText("Why it's one.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Page 1" })).toBeVisible();
  expect(screen.queryByText("Why it's new.")).not.toBeInTheDocument();
});

test("it opens offline and without the question bank as well, and only an exam wins something", async () => {
  onlineManager.setOnline(false);
  await saveAttempt(null, attempt("practice"), QUESTIONS);
  const user = await open("/history/practice", () => Promise.reject(Error()));

  await screen.findByRole("heading", { name: "Your results" });
  expect(screen.getByText(/^Practice quiz: MCP, Course/)).toBeVisible();
  expect(screen.queryByText("Score per Topic")).not.toBeInTheDocument();
  await user.click(screen.getByText("Review Results"));
  expect(topics()).toEqual(["Old name 1 of 1", "MCP 0 of 1"]);

  await user.click(wayBack());
  expect(
    await screen.findByRole("link", { name: /^MCP, Course/ }),
  ).toBeVisible();
});

test("an unknown quiz leads to the list", async () => {
  await saveAttempt(null, attempt("exam"), QUESTIONS);
  const user = await open("/history/nope", async () => Response.json(BANK));

  expect(
    await screen.findByText("This quiz isn't in your history."),
  ).toBeVisible();
  await user.click(wayBack());
  expect(await screen.findByRole("link", { name: /^Exam/ })).toHaveAttribute(
    "href",
    "/history/exam",
  );
});
