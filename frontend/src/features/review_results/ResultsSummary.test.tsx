import { render, renderHook, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import type { AnsweredQuestion } from "@/features/review_results/logic";
import { ResultsSummary } from "@/features/review_results/ResultsSummary";
import type { ExamSection } from "@/shared/question_bank/bank";
import { useShortcuts } from "@/shared/ui/useShortcuts";

afterEach(() => {
  vi.restoreAllMocks();
});

function answered(
  right: boolean,
  section: ExamSection = "build",
): AnsweredQuestion {
  return {
    question: {
      id: "q",
      revision_id: 1,
      type: "true_false",
      section,
      topic: ["Course"],
      prompt: "True?",
      choices: [
        { id: 0, text: "True", correct: true },
        { id: 1, text: "False", correct: false },
      ],
      tags: [],
    },
    selected: [right ? 0 : 1],
  };
}

const START = { to: "/", text: "Back to the start" };

function renderResults(quiz: AnsweredQuestion[], exam: boolean) {
  render(
    <MemoryRouter>
      <ResultsSummary answered={quiz} exam={exam} back={START} />
    </MemoryRouter>,
  );
}

test("shows the overall score, takes the focus and scrolls into view", () => {
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
  renderResults([answered(true), answered(true), answered(false)], false);

  const heading = screen.getByRole("heading", { name: "Your results" });
  expect(heading).toHaveFocus();
  expect(scroll.mock.contexts).toEqual([heading]); // Safari often skips the scroll of focus().
  expect(
    screen.getByText(
      "Out of 3 total questions, you got 2 correct and 1 wrong.",
    ),
  ).toBeInTheDocument();
  expect(screen.getByText("Your score: 66%")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Back to the start" }),
  ).toHaveAttribute("href", "/");
});

test("1 goes back to the start, and one Enter too many stays on the results", async () => {
  const user = userEvent.setup();
  renderHook(useShortcuts); // As App does.
  const results = <ResultsSummary answered={[]} exam={false} back={START} />;
  render(
    <MemoryRouter initialEntries={["/quiz"]}>
      <Routes>
        <Route path="/" element={<p>The start page</p>} />
        <Route path="/quiz" element={<main>{results}</main>} />
      </Routes>
    </MemoryRouter>,
  );

  await user.keyboard("{Enter}");
  expect(screen.getByRole("link")).toHaveTextContent(/^1Back to the start$/);
  await user.keyboard("1");

  expect(screen.getByText("The start page")).toBeInTheDocument();
});

test("after an exam, shows each section's score in the exam's order", () => {
  const quiz = [
    answered(true, "test"),
    answered(true, "build"),
    answered(false, "deploy"),
    answered(true, "deploy"),
    answered(true, "deploy"),
  ];
  renderResults(quiz, true);

  const table = screen.getByRole("table", { name: "Score per Section" });
  expect(
    within(table)
      .getAllByRole("row")
      .map((row) => [row.textContent, row.className]),
  ).toEqual([
    ["Build1 of 1 (100%)", "section-all-correct"],
    ["Test1 of 1 (100%)", "section-all-correct"],
    ["Deploy2 of 3 (66%)", "section-missed"],
  ]);
});

test("after a practice quiz, shows no sections", () => {
  renderResults([answered(true)], false);

  expect(screen.queryByText("Score per Section")).not.toBeInTheDocument();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
});
