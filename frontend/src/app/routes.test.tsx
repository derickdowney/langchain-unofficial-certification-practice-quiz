import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";
import { results } from "@/app/routes";
import type { Quiz } from "@/features/take_quiz/logic";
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
        tags: [],
      },
    ],
    answers: [[1]],
    position: 1,
  };
}

test("an exam ends with the sections and every question", () => {
  render(<MemoryRouter>{results(finished("exam"))}</MemoryRouter>);

  expect(
    screen.getByRole("table", { name: "Score per Section" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Question 1: Incorrect" }),
  ).toBeInTheDocument();
});

test("a practice quiz ends with neither, because it has shown each answer", () => {
  render(<MemoryRouter>{results(finished("practice"))}</MemoryRouter>);

  expect(screen.getByRole("heading", { name: "Your results" })).toBeVisible();
  expect(screen.queryByText("Score per Section")).not.toBeInTheDocument();
  expect(screen.queryByText("Every Question")).not.toBeInTheDocument();
});
