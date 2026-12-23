import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import type { AnsweredQuestion } from "@/features/review_results/logic";
import { QuestionList } from "@/features/review_results/QuestionList";
import type { QuestionType } from "@/shared/question_bank/bank";

afterEach(() => {
  vi.restoreAllMocks();
});

function answered(
  prompt: string,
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
      topic: ["Course"],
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

const QUIZ = [
  answered("Pick blue.", "single_choice", { Red: false, Blue: true }, ["Blue"]),
  answered("The sun is cold.", "true_false", { True: false, False: true }, [
    "True",
  ]),
  answered(
    "Select the even numbers:\n\n- 1\n- 2\n- 4",
    "multiple_select",
    { "1": false, "2": true, "4": true },
    ["2"],
  ),
];

/** What opens and closes the panel. */
const line = () => screen.getByText("Review Questions").closest("summary")!;

/** The list, opened as by a visitor who wants to read the questions again. */
async function renderOpened(quiz: AnsweredQuestion[] = QUIZ) {
  const user = userEvent.setup();
  render(<QuestionList answered={quiz} />);
  await user.click(line());
  return user;
}

/** Each choice's text with its mark, and its classes, which give it its color and its sign. */
function choicesOf(question: HTMLElement): [string | null, string][] {
  const list = question.querySelector(".review-choices") as HTMLElement;
  return within(list)
    .getAllByRole("listitem")
    .map((item) => [item.textContent, item.className]);
}

function questions(): HTMLElement[] {
  return screen.getAllByRole("article");
}

test("the questions stay away until a visitor opens the panel, and leave when it closes", async () => {
  const user = userEvent.setup();
  render(<QuestionList answered={QUIZ} />);

  expect(
    screen.getByRole("heading", { name: "Review Questions" }),
  ).toBeVisible();
  expect(screen.queryByRole("article")).not.toBeInTheDocument();
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();

  await user.click(line());
  expect(questions()).toHaveLength(3);
  expect(questions()[0]).toBeVisible();
  expect(screen.getByRole("checkbox")).toBeVisible();

  await user.click(line());
  expect(screen.queryByRole("article")).not.toBeInTheDocument();
});

test("the panel moves up when its questions would open below the window", async () => {
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");

  // jsdom has no layout: everything is at 0, and so in the window.
  const user = await renderOpened();
  await user.click(line());
  expect(scroll).not.toHaveBeenCalled();

  // As on a phone: the first question is at the end of the window, where the arrows cover it.
  vi.spyOn(
    HTMLHeadingElement.prototype,
    "getBoundingClientRect",
  ).mockReturnValue(new DOMRect(0, window.innerHeight - 40, 100, 20));
  await user.click(line());
  expect(scroll.mock.contexts).toEqual([line().closest("details")]);
});

test("shows every question in quiz order, with each answer marked", async () => {
  await renderOpened();

  expect(
    screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
  ).toEqual([
    "Question 1: Correct",
    "Question 2: Incorrect",
    // Half right is still wrong.
    "Question 3: Incorrect",
  ]);
  const [right, wrong, halfRight] = questions();
  expect(choicesOf(right)).toEqual([
    ["Red", "choice"],
    ["BlueYour answer: correct", "choice choice-right"],
  ]);
  expect(choicesOf(wrong)).toEqual([
    ["TrueYour answer: incorrect", "choice choice-wrong"],
    ["FalseCorrect answer you missed", "choice choice-missed"],
  ]);
  expect(choicesOf(halfRight)).toEqual([
    ["1", "choice"],
    ["2Your answer: correct", "choice choice-right"],
    ["4Correct answer you missed", "choice choice-missed"],
  ]);
});

test("a list in a prompt stays a list, apart from the choices", async () => {
  await renderOpened();

  const prompt = questions()[2].querySelector(".markdown ul") as HTMLElement;
  expect(within(prompt).getAllByRole("listitem")).toHaveLength(3);
  expect(prompt).not.toHaveClass("review-choices");
});

test("the checkbox shows only the wrong answers, which keep their numbers", async () => {
  const user = await renderOpened();
  const checkbox = screen.getByRole("checkbox", {
    name: "Only show the ones I got wrong",
  });

  await user.click(checkbox);
  expect(
    screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
  ).toEqual(["Question 2: Incorrect", "Question 3: Incorrect"]);

  await user.click(checkbox);
  expect(questions()).toHaveLength(3);
});

test("without a wrong answer there is no checkbox, which would hide every question", async () => {
  await renderOpened(QUIZ.slice(0, 1));

  expect(questions()).toHaveLength(1);
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
});
