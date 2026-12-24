import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import { results, routes } from "@/app/routes";
import type { Quiz } from "@/features/take_quiz/logic";
import { BANK_FORMAT, type QuestionBank } from "@/shared/question_bank/bank";
import type { QuizMode } from "@/shared/quiz_settings";

function finished(mode: QuizMode): Quiz {
  return {
    id: "quiz-1",
    startedAt: "2026-12-16T21:43:42.000Z",
    mode,
    bankVersion: "a",
    settings: null,
    topics: [["Course"]],
    questions: [
      {
        id: "q",
        revision_id: 1,
        type: "true_false",
        section: "test",
        topic: ["Course"],
        prompt: "True?",
        choices: [
          { id: 0, text: "True", correct: true },
          { id: 1, text: "False", correct: false },
        ],
        explanation: "It just is.",
        sources: ["[The page](https://example.com/page)"],
        tags: [],
      },
    ],
    answers: [[1]],
    position: 1,
  };
}

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // An empty database for each test.
});

/** Shows the results of a quiz that has just ended. The site's other pages are there as well. */
function renderResults(quiz: Quiz) {
  const bank: QuestionBank = {
    format: BANK_FORMAT,
    version: quiz.bankVersion,
    topics: quiz.topics,
    questions: quiz.questions,
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(bank)),
  );
  const page = <main>{results(quiz)}</main>;
  const router = createMemoryRouter(
    [...routes, { path: "/results", element: page }],
    { initialEntries: ["/results"] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

test.each<[QuizMode, string[]]>([
  ["exam", ["Score per Topic", "Review Results"]],
  ["practice", ["Review Results"]],
])("only an exam ends with a table of the topics (%s)", (mode, parts) => {
  renderResults(finished(mode));

  expect(screen.getByRole("heading", { name: "Your results" })).toBeVisible();
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
  ).toEqual(parts);
});

test("the topics are in course order, however they were asked", () => {
  const quiz = finished("exam");
  const [question] = quiz.questions;
  const topics = [
    ["Course", "Skills"],
    ["Course", "MCP"],
  ];
  renderResults({
    ...quiz,
    topics: [["Course"], ...topics],
    questions: topics
      .toReversed()
      .map((topic, i) => ({ ...question, id: `q${i}`, topic })),
    answers: [[0], [1]],
  });

  expect(
    screen.getAllByRole("rowheader").map(({ textContent }) => textContent),
  ).toEqual(["Skills", "MCP"]);
});

test.each<QuizMode>(["exam", "practice"])(
  "the results explain each answer in both modes (%s)",
  async (mode) => {
    const user = userEvent.setup();
    renderResults(finished(mode));
    await user.click(screen.getByText("Review Results"));
    expect(screen.getByText("It just is.")).not.toBeVisible();

    await user.click(screen.getByText("True?"));
    expect(screen.getByText("It just is.")).not.toBeVisible();

    await user.click(
      screen.getByRole("heading", { name: "Explanation", level: 4 }),
    );
    expect(screen.getByText("It just is.")).toBeVisible();
    expect(screen.getByRole("link", { name: "The page" })).toBeVisible();
  },
);

test.each<QuizMode>(["exam", "practice"])(
  "after both modes (%s), one line opens the results, a button collapses them, and a checkbox filters them",
  async (mode) => {
    const user = userEvent.setup();
    renderResults(finished(mode));
    const line = screen.getByText("Review Results");
    const topic = () => screen.queryByText("Course", { selector: "summary" });
    expect(screen.getByRole("link")).toHaveAttribute("href", "/");

    expect(topic()).toBeNull();
    await user.click(line);
    expect(topic()).toHaveTextContent(
      mode === "exam" ? "Course 0 of 1 ✗ 0%" : /^Course 0 of 1$/,
    );
    const question = screen.getByText(/^Question 1/);
    expect(question).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(question).not.toBeVisible();
    await user.click(screen.getByRole("button", { name: "Expand all" }));
    expect(question).toBeVisible();

    const checkbox = screen.getByRole("checkbox");
    await user.click(checkbox);
    expect(checkbox).toBeChecked();

    await user.click(line);
    expect(topic()).toBeNull();
  },
);

test.each<[QuizMode, RegExp]>([
  ["exam", /^Exam Mode/],
  ["practice", /^Practice Mode/],
])(
  "back at the start, the mode is still the same (%s), and nothing else is chosen",
  async (mode, name) => {
    const user = userEvent.setup();
    renderResults(finished(mode));

    await user.click(screen.getByRole("link", { name: "Back to the start" }));
    expect(await screen.findByRole("radio", { name })).toBeChecked();
    expect(screen.queryByRole("checkbox", { checked: true })).toBeNull();
    if (mode === "exam") {
      expect(screen.getByRole("group", { name: "Exam topics" })).toHaveFocus();
      await user.tab();
      expect(screen.getByRole("checkbox", { name: /^Course/ })).toHaveFocus();
    }
  },
);
