import { render, renderHook, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import type { AnsweredQuestion } from "@/features/review_results/logic";
import { ResultsSummary } from "@/features/review_results/ResultsSummary";
import { useShortcuts } from "@/shared/ui/useShortcuts";

afterEach(() => {
  vi.restoreAllMocks();
});

const TOPICS = [
  ["Course"],
  ["Course", "Module 1"],
  ["Course", "Module 1", "Tools"],
  ["Course", "Module 1", "MCP"],
  ["Course", "Module 1", "Skills"],
  ["Course", "Module 2"],
  ["Course", "Module 2", "Server"],
];

function answered(
  right: boolean,
  topic: string[] = TOPICS[2],
): AnsweredQuestion {
  return {
    question: {
      id: "q",
      revision_id: 1,
      type: "true_false",
      section: "build",
      topic,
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

/** So many questions of a topic, of which so many are right. */
const results = (topic: string[], right: number, total: number) =>
  Array.from({ length: total }, (_, i) => answered(i < right, topic));

const START = { to: "/", text: "Back to the start" };

function renderResults(quiz: AnsweredQuestion[], exam: boolean) {
  render(
    <MemoryRouter>
      <ResultsSummary
        answered={quiz}
        topics={TOPICS}
        exam={exam}
        back={START}
      />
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

test("one Enter too many stays on the results, and the link goes back to the start", async () => {
  const user = userEvent.setup();
  renderHook(useShortcuts); // As App does.
  const summary = (
    <ResultsSummary answered={[]} topics={[]} exam={false} back={START} />
  );
  render(
    <MemoryRouter initialEntries={["/quiz"]}>
      <Routes>
        <Route path="/" element={<p>The start page</p>} />
        <Route path="/quiz" element={<main>{summary}</main>} />
      </Routes>
    </MemoryRouter>,
  );

  await user.keyboard("{Enter}");
  expect(screen.getByRole("heading", { name: "Your results" })).toBeVisible();
  await user.click(screen.getByRole("link", { name: "Back to the start" }));

  expect(screen.getByText("The start page")).toBeInTheDocument();
});

test("after an exam, shows each topic's score and what that has won, in course order", () => {
  const server = ["Course", "Module 2", "Server"];
  renderResults(
    [
      answered(true, server),
      ...results(["Course", "Module 1", "MCP"], 9, 11),
      ...results(["Course", "Module 1", "Tools"], 10, 11),
      ...results(["Course", "Module 1", "Skills"], 7, 9),
      answered(true, server),
    ],
    true,
  );

  const table = screen.getByRole("table", { name: "Score per Topic" });
  expect(
    within(table)
      .getAllByRole("row")
      .map((row) => [
        ...[...row.children].map((cell) => cell.textContent),
        within(row).getByRole("img").getAttribute("aria-label"),
      ]),
  ).toEqual([
    ["Tools", "10 of 11", "✓ 90%", "passed with 90%"],
    ["MCP", "9 of 11", "✓ 81%", "passed with 81%"],
    ["Skills", "7 of 9", "✗ 77%", "not passed, 77%"],
    ["Server", "2 of 2", "", "gold star"],
  ]);
});

test("after a practice quiz, shows no topics, and nothing is won", () => {
  renderResults([answered(true)], false);

  expect(screen.queryByText("Score per Topic")).not.toBeInTheDocument();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
});
