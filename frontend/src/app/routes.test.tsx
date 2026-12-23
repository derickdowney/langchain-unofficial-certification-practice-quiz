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

test("only an exam ends with the score of each section", () => {
  const { unmount } = render(
    <MemoryRouter>{results(finished("exam"))}</MemoryRouter>,
  );
  expect(
    screen.getByRole("table", { name: "Score per Section" }),
  ).toBeInTheDocument();
  unmount();

  render(<MemoryRouter>{results(finished("practice"))}</MemoryRouter>);
  expect(screen.getByRole("heading", { name: "Your results" })).toBeVisible();
  expect(screen.queryByText("Score per Section")).not.toBeInTheDocument();
});

test.each<QuizMode>(["exam", "practice"])(
  "after both modes (%s), 1 goes back, 2 opens the review, and 3 is for its checkbox",
  async (mode) => {
    const user = userEvent.setup();
    renderHook(useShortcuts); // As App does.
    const page = <main>{results(finished(mode))}</main>;
    render(<MemoryRouter>{page}</MemoryRouter>);
    const line = screen.getByText("Review Questions").closest("summary");
    expect(screen.getByRole("link")).toHaveTextContent(/^1/);
    expect(line).toHaveTextContent(/^2/);
    expect(screen.queryByRole("article")).not.toBeInTheDocument();

    await user.keyboard("2");
    expect(
      screen.getByRole("heading", { name: "Question 1: Incorrect" }),
    ).toBeVisible();
    const checkbox = screen.getByRole("checkbox");
    expect(checkbox.closest("label")).toHaveTextContent(/^3/);
    await user.keyboard("3");
    expect(checkbox).toBeChecked();

    await user.keyboard("2");
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  },
);
