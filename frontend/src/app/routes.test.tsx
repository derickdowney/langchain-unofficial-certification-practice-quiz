import { render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";
import { results } from "@/app/routes";
import type { Quiz } from "@/features/take_quiz/logic";
import type { QuizMode } from "@/shared/quiz_settings";
import { useShortcuts } from "@/shared/ui/useShortcuts";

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

test.each<[QuizMode, string[]]>([
  ["exam", ["Score per Section", "Review Results"]],
  ["practice", ["Review Results"]],
])("only an exam ends with the score of each section (%s)", (mode, parts) => {
  render(<MemoryRouter>{results(finished(mode))}</MemoryRouter>);

  expect(screen.getByRole("heading", { name: "Your results" })).toBeVisible();
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
  ).toEqual(parts);
});

test.each<QuizMode>(["exam", "practice"])(
  "the results explain each answer in both modes (%s)",
  async (mode) => {
    const user = userEvent.setup();
    render(<MemoryRouter>{results(finished(mode))}</MemoryRouter>);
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
  "after both modes (%s), 1 goes back, 2 opens the results, 3 collapses them, and 4 is for the checkbox",
  async (mode) => {
    const user = userEvent.setup();
    renderHook(useShortcuts); // As App does.
    const page = <main>{results(finished(mode))}</main>;
    render(<MemoryRouter>{page}</MemoryRouter>);
    const line = screen.getByText("Review Results").closest("summary");
    expect(screen.getByRole("link")).toHaveTextContent(/^1/);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/");
    expect(line).toHaveTextContent(/^2/);

    expect(screen.queryByText("Course")).not.toBeInTheDocument();
    await user.keyboard("2");
    expect(screen.getByText("Course")).toHaveTextContent("Course 0 of 1");
    const question = screen.getByText(/^Question 1/);
    expect(question).toBeVisible();

    expect(screen.getByRole("button")).toHaveTextContent("3Collapse all");
    await user.keyboard("3");
    expect(question).not.toBeVisible();
    expect(screen.getByRole("button")).toHaveTextContent("3Expand all");
    await user.keyboard("3");
    expect(question).toBeVisible();

    const checkbox = screen.getByRole("checkbox");
    expect(checkbox.closest("label")).toHaveTextContent(/^4/);
    await user.keyboard("4");
    expect(checkbox).toBeChecked();

    await user.keyboard("2");
    expect(screen.queryByText("Course")).not.toBeInTheDocument();
  },
);
