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
  topic: string[],
  selected: number[],
  section: ExamSection = "build",
): AnsweredQuestion {
  return {
    question: {
      id: "q",
      revision_id: 1,
      type: "true_false",
      section,
      topic,
      prompt: "True?",
      choices: [
        { id: 0, text: "True", correct: true },
        { id: 1, text: "False", correct: false },
      ],
      tags: [],
    },
    selected,
  };
}

const TOPICS = [["One"], ["Two"], ["Three"], ["Four"]].map((path) => [
  "Course",
  ...path,
]);

/** A quiz with one answer for each entry: the topic's name, and whether it was right. */
function renderResults(...answers: [string, boolean][]) {
  render(
    <MemoryRouter>
      <ResultsSummary
        answered={answers.map(([name, right]) =>
          answered(["Course", name], [right ? 0 : 1]),
        )}
        topics={TOPICS}
        exam={false}
      />
    </MemoryRouter>,
  );
}

const MISSED = "Topics with Any Incorrect Answers";
const ALL_CORRECT = "Topics with All Correct Answers";

function rowsOf(table: string): (string | null)[] {
  return within(screen.getByRole("table", { name: table }))
    .getAllByRole("row")
    .map((row) => row.textContent);
}

test("shows the overall score, takes the focus and scrolls into view", () => {
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
  renderResults(["One", true], ["One", true], ["Two", false]);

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
  const results = <ResultsSummary answered={[]} topics={TOPICS} exam={false} />;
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

test("separates the topics with a wrong answer, each section in course order", () => {
  renderResults(
    ["Four", true],
    ["Three", false],
    ["Two", true],
    ["One", true],
    // Partly right still counts as missed.
    ["One", false],
  );

  expect(
    screen.getByRole("heading", { name: "Score per Topic" }),
  ).toBeInTheDocument();
  expect(screen.getAllByRole("table").map((table) => table.className)).toEqual([
    "topics-missed",
    "topics-all-correct",
  ]);
  expect(rowsOf(MISSED)).toEqual([
    "Course → One1 of 2",
    "Course → Three0 of 1",
  ]);
  expect(rowsOf(ALL_CORRECT)).toEqual([
    "Course → Two1 of 1",
    "Course → Four1 of 1",
  ]);
  expect(
    screen.getByRole("rowheader", { name: "Course → One" }),
  ).toBeInTheDocument();
});

test.each([
  ["every answer is right", true, ALL_CORRECT, MISSED],
  ["every topic has a wrong answer", false, MISSED, ALL_CORRECT],
])("leaves out the empty section when %s", (_name, right, shown, left) => {
  renderResults(["One", right], ["Two", right]);

  expect(screen.getByRole("table", { name: shown })).toBeInTheDocument();
  expect(screen.queryByText(left)).not.toBeInTheDocument();
});

test("after an exam, shows each section's score in the exam's order, before the topics", () => {
  const sections: [ExamSection, boolean][] = [
    ["test", true],
    ["build", true],
    ["deploy", false],
    ["deploy", true],
    ["deploy", true],
  ];
  render(
    <MemoryRouter>
      <ResultsSummary
        answered={sections.map(([section, right]) =>
          answered(["Course", "One"], [right ? 0 : 1], section),
        )}
        topics={TOPICS}
        exam
      />
    </MemoryRouter>,
  );

  const table = screen.getByRole("table", { name: "Score per Section" });
  expect(
    within(table)
      .getAllByRole("row")
      .map((row) => row.textContent),
  ).toEqual(["Build1 of 1 (100%)", "Test1 of 1 (100%)", "Deploy2 of 3 (66%)"]);
  expect(
    within(table)
      .getAllByRole("row")
      .map((row) => row.className),
  ).toEqual(["section-all-correct", "section-all-correct", "section-missed"]);
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
  ).toEqual(["Score per Section", "Score per Topic"]);
});

test("after a practice quiz, shows no sections", () => {
  renderResults(["One", true]);

  expect(screen.queryByText("Score per Section")).not.toBeInTheDocument();
  expect(screen.getAllByRole("table")).toHaveLength(1);
});
