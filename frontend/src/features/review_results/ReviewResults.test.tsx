import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import type { AnsweredQuestion } from "@/features/review_results/logic";
import { ReviewResults } from "@/features/review_results/ReviewResults";
import type { QuestionType } from "@/shared/question_bank/bank";

afterEach(() => {
  vi.restoreAllMocks();
});

function answered(
  prompt: string,
  topic: string[],
  type: QuestionType,
  choices: Record<string, boolean>,
  selected: string[],
): AnsweredQuestion {
  const texts = Object.keys(choices);
  return {
    question: {
      id: prompt,
      revision_id: 1,
      type,
      section: "build",
      topic: ["Course", ...topic],
      prompt,
      // Ids out of order, so that the test sees the order shown, not the ids' order.
      choices: texts.map((text, i) => ({
        id: texts.length - i,
        text,
        correct: choices[text],
      })),
      tags: [],
    },
    selected: selected.map((text) => texts.length - texts.indexOf(text)),
  };
}

const TOPICS = [
  ["Course"],
  ["Course", "Module 1"],
  ["Course", "Module 1", "Context"],
  ["Course", "Module 1", "Tools"],
  ["Course", "Module 1", "Tools", "MCP"],
  ["Course", "Module 2"],
  ["Course", "Module 2", "Server"],
];

const MCP = ["Module 1", "Tools", "MCP"];
const QUIZ = [
  answered("Pick blue.", MCP, "single_choice", { Red: false, Blue: true }, [
    "Blue",
  ]),
  answered(
    "The sun is cold.",
    ["Module 1", "Context"],
    "true_false",
    { True: false, False: true },
    ["True"],
  ),
  answered(
    "Select the even numbers:\n\n- 1\n- 2\n- 4",
    MCP,
    "multiple_select",
    { "1": false, "2": true, "4": true },
    ["2"],
  ),
  answered(
    "Water is wet.",
    ["Module 2", "Server"],
    "true_false",
    { True: true, False: false },
    ["True"],
  ),
];

/** The results, opened as by a visitor who wants more than the score. */
async function renderOpened(quiz: AnsweredQuestion[] = QUIZ, exam = false) {
  const user = userEvent.setup();
  render(<ReviewResults answered={quiz} topics={TOPICS} exam={exam} />);
  await user.click(screen.getByText("Review Results"));
  return user;
}

/** The lines on screen: every topic and question that isn't in a closed topic, with an indent for its level. */
function linesOnScreen(): string[] {
  return [...document.querySelectorAll(".topic-results summary")]
    .filter((line) => {
      const around = line.parentElement!.parentElement!;
      return !around.closest("details:not([open])");
    })
    .map((line) => {
      let indent = line.querySelector("h3") ? "  " : "";
      let list = line.closest(".topic-results")!.parentElement!;
      while (list.closest(".topic-results")) {
        indent += "  ";
        list = list.closest(".topic-results")!.parentElement!;
      }
      return indent + (line.querySelector("h3") ?? line).textContent;
    });
}

const EVERYTHING = [
  "Module 1 1 of 3",
  "  Context 0 of 1",
  "    Question 2: Incorrect",
  "  Tools 1 of 2",
  "    MCP 1 of 2",
  "      Question 1: Correct",
  // Half right is still wrong.
  "      Question 3: Incorrect",
  "Module 2 1 of 1",
  "  Server 1 of 1",
  "    Question 4: Correct",
];
const TOPICS_ONLY = EVERYTHING.filter((line) => !line.includes("Question"));

const topic = (name: string) => screen.getByText(name, { exact: false });
const button = (name: string) => screen.getByRole("button", { name });
const checkbox = () =>
  screen.getByRole("checkbox", { name: "Only show the ones I got wrong" });

/** A question by its prompt, and what opens and closes it. */
function question(prompt: string) {
  const item = screen.getByText(prompt).closest("article")!;
  return { item, line: item.querySelector("summary")! };
}

/** Each choice's text with its mark, and its classes, which give it its color and its sign. */
function choicesOf(prompt: string): [string | null, string][] {
  const list = question(prompt).item.querySelector(".review-choices");
  return within(list as HTMLElement)
    .getAllByRole("listitem")
    .map((item) => [item.textContent, item.className]);
}

test("the results stay away until a visitor opens them, and then show every topic and every question", async () => {
  const user = userEvent.setup();
  render(<ReviewResults answered={QUIZ} topics={TOPICS} exam={false} />);
  expect(screen.getByRole("heading", { name: "Review Results" })).toBeVisible();
  expect(linesOnScreen()).toEqual([]);
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();

  await user.click(screen.getByText("Review Results"));
  expect(linesOnScreen()).toEqual(EVERYTHING);
  expect(
    [...document.querySelectorAll("summary > span")].map((s) => s.className),
  ).toEqual([
    "", // No color where there are only subtopics.
    "topic-missed",
    "",
    "topic-missed", // Partly right still counts as missed.
    "",
    "topic-all-correct",
  ]);

  await user.click(screen.getByText("Review Results"));
  expect(linesOnScreen()).toEqual([]);
});

test("after an exam, each topic shows what that has won, and those above them have no mark", async () => {
  const user = await renderOpened(QUIZ, true);
  await user.click(button("Collapse all"));
  const lines = [
    "Module 1 1 of 3",
    "  Context 0 of 1 ✗ 0%",
    "  Tools 1 of 2",
    "    MCP 1 of 2 ✗ 50%",
    "Module 2 1 of 1",
    "  Server 1 of 1 ", // With a star.
  ];
  expect(linesOnScreen()).toEqual(lines);
  const [server] = screen.getAllByRole("img", { name: "gold star" });
  expect(topic("Server")).toContainElement(server);
  expect(document.querySelector("[class^=topic-]:not(ul)")).toBeNull(); // The colors after a practice quiz.

  await user.click(checkbox());
  expect(linesOnScreen()).toEqual(lines.slice(0, 4));
});

test("a topic closes with everything in it, and opens again as it was", async () => {
  const user = await renderOpened();

  await user.click(topic("MCP"));
  await user.click(topic("Module 1"));
  expect(linesOnScreen()).toEqual([
    "Module 1 1 of 3",
    "Module 2 1 of 1",
    "  Server 1 of 1",
    "    Question 4: Correct",
  ]);

  await user.click(topic("Module 1"));
  expect(linesOnScreen()).toEqual(
    EVERYTHING.filter((line) => !/Question [13]/.test(line)),
  );
});

test("one button leaves only the topics with their scores, and brings every question back", async () => {
  const user = await renderOpened();

  await user.click(button("Collapse all"));
  expect(linesOnScreen()).toEqual(TOPICS_ONLY);

  // With one topic open, there is something to collapse again.
  await user.click(topic("Server"));
  expect(linesOnScreen()).toEqual([...TOPICS_ONLY, "    Question 4: Correct"]);
  await user.click(button("Collapse all"));
  expect(linesOnScreen()).toEqual(TOPICS_ONLY);

  await user.click(button("Expand all"));
  expect(linesOnScreen()).toEqual(EVERYTHING);
});

test("the button collapses while a question is in view, and otherwise it expands", async () => {
  const user = await renderOpened();
  await user.click(topic("Module 1"));
  await user.click(button("Collapse all"));
  expect(linesOnScreen()).toEqual([
    "Module 1 1 of 3", // Still closed.
    "Module 2 1 of 1",
    "  Server 1 of 1",
  ]);
  await user.click(button("Expand all"));
  expect(linesOnScreen()).toEqual(EVERYTHING);

  // Everything closed by hand: with the modules, or with the topics that have a wrong answer.
  await user.click(topic("Module 1"));
  await user.click(topic("Module 2"));
  await user.click(button("Expand all"));
  expect(linesOnScreen()).toEqual(EVERYTHING);
  await user.click(checkbox());
  await user.click(topic("Context"));
  await user.click(topic("MCP"));
  expect(button("Expand all")).toBeVisible();
});

test("the checkbox leaves only the wrong answers and their topics, with their numbers and scores", async () => {
  const user = await renderOpened();
  await user.click(topic("Context"));
  await user.click(question("Select the even numbers:").line);

  await user.click(checkbox());
  expect(linesOnScreen()).toEqual([
    "Module 1 1 of 3",
    "  Context 0 of 1", // Still closed.
    "  Tools 1 of 2",
    "    MCP 1 of 2",
    "      Question 3: Incorrect",
  ]);
  expect(screen.getByText("Your answer: correct")).toBeVisible(); // Still open.

  // It also closes the topics that aren't there now.
  await user.click(button("Collapse all"));
  await user.click(checkbox());
  expect(linesOnScreen()).toEqual(TOPICS_ONLY);
});

test("without a wrong answer there is no checkbox, which would hide everything", async () => {
  await renderOpened(QUIZ.slice(0, 1));

  // And no line for the course, the module and the topic, which would repeat the score.
  expect(linesOnScreen()).toEqual(["MCP 1 of 1", "  Question 1: Correct"]);
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
});

test("a question shows its number, its result and its text, and its choices only once it's opened", async () => {
  const user = await renderOpened();
  const { item, line } = question("Pick blue.");
  const feedback = within(item).getByText("Suggest a change to this question");
  expect(line).toHaveTextContent("Question 1: CorrectPick blue.");
  expect(screen.getByText("Pick blue.")).toBeVisible();
  expect(screen.getByText("Blue")).not.toBeVisible();
  expect(feedback).not.toBeVisible();

  await user.click(screen.getByText("Pick blue."));
  expect(screen.getByText("Blue")).toBeVisible();
  expect(feedback).toBeVisible();
  expect(feedback).toHaveAttribute("href", expect.stringMatching(/Pick\+blue/));
  expect(choicesOf("Pick blue.")).toEqual([
    ["Red", "choice"],
    ["BlueYour answer: correct", "choice choice-right"],
  ]);
  for (const mark of screen.getAllByText("Correct answer you missed")) {
    expect(mark).not.toBeVisible();
  }

  await user.click(line);
  expect(screen.getByText("Blue")).not.toBeVisible();
});

test("each answer is marked", async () => {
  await renderOpened();

  expect(choicesOf("The sun is cold.")).toEqual([
    ["TrueYour answer: incorrect", "choice choice-wrong"],
    ["FalseCorrect answer you missed", "choice choice-missed"],
  ]);
  expect(choicesOf("Select the even numbers:")).toEqual([
    ["1", "choice"],
    ["2Your answer: correct", "choice choice-right"],
    ["4Correct answer you missed", "choice choice-missed"],
  ]);
});

test("a list in a prompt stays a list, apart from the choices", async () => {
  await renderOpened();

  const { item } = question("Select the even numbers:");
  const prompt = item.querySelector(".markdown ul") as HTMLElement;
  expect(within(prompt).getAllByRole("listitem")).toHaveLength(3);
  expect(prompt).not.toHaveClass("review-choices");
});

test("the page moves only to show what a visitor has opened", async () => {
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
  const user = await renderOpened();
  await user.click(button("Collapse all"));
  await user.click(button("Expand all"));
  await user.click(topic("MCP"));
  scroll.mockClear(); // The panel itself has moved.
  await user.click(button("Collapse all"));
  await user.click(button("Expand all"));
  await user.click(topic("Module 1"));
  expect(scroll).not.toHaveBeenCalled();

  // The first line in a topic, and all of a question.
  await user.click(topic("Module 1"));
  const { item, line } = question("Pick blue.");
  await user.click(line);
  expect(scroll.mock.contexts).toEqual([
    topic("Context").closest("summary"),
    item.querySelector("details"),
  ]);
  expect(scroll.mock.calls).toEqual([
    [{ block: "nearest" }],
    [{ block: "nearest" }],
  ]);

  await user.click(line);
  expect(scroll).toHaveBeenCalledTimes(2);
});

test("an explanation has its own line below the choices, and the page moves only for it", async () => {
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
  const [pickBlue] = QUIZ;
  const question = { ...pickBlue.question, explanation: "It just is." };
  const user = await renderOpened([{ ...pickBlue, question }]);
  await user.click(screen.getByText("Pick blue."));
  expect(screen.getByText("Blue")).toBeVisible();
  expect(screen.getByText("It just is.")).not.toBeVisible();
  scroll.mockClear();

  // Without a key, unlike in the quiz.
  const line = screen.getByText("Explanation");
  expect(line.closest("summary")).not.toHaveAttribute("aria-keyshortcuts");
  await user.click(line);
  expect(screen.getByText("It just is.")).toBeVisible();
  expect(scroll.mock.contexts).toEqual([line.closest("details")]);

  await user.click(line);
  expect(screen.getByText("Blue")).toBeVisible();
  expect(scroll).toHaveBeenCalledOnce();
});
