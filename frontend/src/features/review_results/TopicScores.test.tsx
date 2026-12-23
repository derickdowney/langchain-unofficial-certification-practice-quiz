import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import type { AnsweredQuestion } from "@/features/review_results/logic";
import { TopicScores } from "@/features/review_results/TopicScores";

function answered(topic: string[], right: boolean): AnsweredQuestion {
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

/** Each line of a list with an indent for its level, and its class, which gives it its color. */
function linesOf(list: Element, indent = ""): [string, string][] {
  return [...list.children].flatMap((item) => {
    const [line, ...sublists] = item.children;
    return [
      [indent + line.textContent, line.className],
      ...sublists.flatMap((sublist) => linesOf(sublist, `${indent}  `)),
    ] as [string, string][];
  });
}

test("opens a list that is nested as in the course, with a color for each topic that has questions", async () => {
  const user = userEvent.setup();
  render(
    <TopicScores
      answered={[
        answered(["Course", "Module 1", "Tools", "MCP"], true),
        answered(["Course", "Module 1", "Tools", "Middleware"], false),
        answered(["Course", "Module 1", "Context"], true),
        answered(["Course", "Module 1", "Tools", "MCP"], false),
        answered(["Course", "Module 2", "Server"], true),
      ]}
      topics={[
        ["Course"],
        ["Course", "Module 1"],
        ["Course", "Module 1", "Context"],
        ["Course", "Module 1", "Tools"],
        ["Course", "Module 1", "Tools", "MCP"],
        ["Course", "Module 1", "Tools", "Middleware"],
        ["Course", "Module 2"],
        ["Course", "Module 2", "Server"],
      ]}
    />,
  );
  expect(screen.queryByRole("list")).not.toBeInTheDocument();

  await user.click(screen.getByText("Score per Topic"));
  expect(linesOf(screen.getAllByRole("list")[0])).toEqual([
    ["Course 3 of 5", ""],
    ["  Module 1 2 of 4", ""],
    ["    Context 1 of 1", "topic-all-correct"],
    ["    Tools 1 of 3", ""],
    // Partly right still counts as missed.
    ["      MCP 1 of 2", "topic-missed"],
    ["      Middleware 0 of 1", "topic-missed"],
    ["  Module 2 1 of 1", ""],
    ["    Server 1 of 1", "topic-all-correct"],
  ]);
});
