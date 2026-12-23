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
        tags: [],
      },
    ],
    answers: [[1]],
    position: 1,
  };
}

test.each<[QuizMode, string[]]>([
  ["exam", ["Score per Section", "Score per Topic", "Review Questions"]],
  ["practice", ["Score per Topic", "Review Questions"]],
])("only an exam ends with the score of each section (%s)", (mode, parts) => {
  render(<MemoryRouter>{results(finished(mode))}</MemoryRouter>);

  expect(screen.getByRole("heading", { name: "Your results" })).toBeVisible();
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
  ).toEqual(parts);
});

test.each<QuizMode>(["exam", "practice"])(
  "after both modes (%s), 1 goes back, 2 opens the topics, 3 the review, and 4 is for its checkbox",
  async (mode) => {
    const user = userEvent.setup();
    renderHook(useShortcuts); // As App does.
    const page = <main>{results(finished(mode))}</main>;
    render(<MemoryRouter>{page}</MemoryRouter>);
    const line = (title: string) => screen.getByText(title).closest("summary");
    expect(screen.getByRole("link")).toHaveTextContent(/^1/);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/");
    expect(line("Score per Topic")).toHaveTextContent(/^2/);
    expect(line("Review Questions")).toHaveTextContent(/^3/);

    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
    await user.keyboard("2");
    expect(screen.getByRole("listitem")).toHaveTextContent("Course 0 of 1");
    await user.keyboard("2");
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();

    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    await user.keyboard("3");
    expect(
      screen.getByRole("heading", { name: "Question 1: Incorrect" }),
    ).toBeVisible();
    const checkbox = screen.getByRole("checkbox");
    expect(checkbox.closest("label")).toHaveTextContent(/^4/);
    await user.keyboard("4");
    expect(checkbox).toBeChecked();

    await user.keyboard("3");
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  },
);
