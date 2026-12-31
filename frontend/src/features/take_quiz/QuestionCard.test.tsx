import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { startQuiz } from "@/features/take_quiz/logic";
import { readQuiz, writeQuiz } from "@/features/take_quiz/store";
import {
  STARTED_AT,
  answerSky,
  bank,
  button,
  checkbox,
  choice,
  even,
  explanation,
  feedbackLink,
  heading,
  renderPage,
  renderQuiz,
  request,
  status,
  startEachTestAfresh,
} from "@/features/take_quiz/test-helpers";

startEachTestAfresh();

test("a right answer is marked, and can't be changed", async () => {
  const user = userEvent.setup();
  await renderQuiz();

  expect(
    screen.getByRole("group", { name: "What color is the sky?" }),
  ).toBeInTheDocument();
  expect(status()).toBeEmptyDOMElement();
  expect(screen.queryByRole("button", { name: "Submit" })).toBeNull();

  await user.click(choice(/Blue/));

  expect(status()).toHaveTextContent(/^Correct$/);
  expect(choice(/^Blue Your answer: correct$/)).toBeDisabled();
  expect(choice(/^Red$/)).toBeDisabled();
  expect(button("Next question")).toHaveFocus();
});

test("a wrong answer shows the correct one", async () => {
  const user = userEvent.setup();
  await renderQuiz();

  await user.click(choice(/Red/));

  expect(status()).toHaveTextContent("Incorrect");
  expect(choice(/^Red Your answer: incorrect$/)).toBeInTheDocument();
  expect(choice(/^Blue Correct answer you missed$/)).toBeInTheDocument();
  expect(choice(/^Green$/)).toBeInTheDocument();
});

test("the next question gets the focus and scrolls into view, with nothing selected", async () => {
  const user = userEvent.setup();
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
  await renderQuiz();
  expect(heading("Question 1 of 3")).toHaveFocus();

  await answerSky(user);

  expect(heading("Question 2 of 3")).toHaveFocus();
  // Not left to focus(), whose scroll Safari often skips. Chromium never does, so the end-to-end
  // tests wouldn't notice.
  expect(scroll.mock.contexts.at(-1)).toBe(heading("Question 2 of 3"));
  expect(button("Submit")).toBeDisabled();
});

test("a multiple select answer without every correct choice is wrong", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await answerSky(user);

  expect(screen.getByText("Select all that apply.")).toBeInTheDocument();
  const two = screen.getByRole("checkbox", { name: /Two/ });
  await user.click(two);
  await user.click(two);
  expect(button("Submit")).toBeDisabled();
  await user.click(two);
  expect(status()).toBeEmptyDOMElement(); // Ticking a box submits nothing.
  await user.click(button("Submit"));

  expect(status()).toHaveTextContent("Incorrect");
  expect(
    screen.getByRole("checkbox", { name: /^Four Correct answer you missed$/ }),
  ).not.toBeChecked();
});

// The classes matter too: the styles in shared/ui give each its color, and its check mark or cross.
test("each choice says whether it was picked right, picked wrong or missed", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await user.click(choice(/Blue/));
  expect(choice(/Blue/)).toHaveClass("choice-right");
  expect(screen.getByText("Correct")).toHaveClass("answer-right");
  await user.click(button("Next question"));

  await user.click(checkbox(/Two/));
  await user.click(checkbox(/Three/));
  await user.click(button("Submit"));

  const choices = screen
    .getAllByRole("checkbox")
    .map((box) => box.closest("label")!)
    .map((label) => [label.textContent, label.className]);
  expect(choices).toEqual([
    ["1ThreeYour answer: incorrect", "choice choice-wrong"],
    ["2FourCorrect answer you missed", "choice choice-missed"],
    ["3Five", "choice"],
    ["4TwoYour answer: correct", "choice choice-right"],
  ]);
  expect(screen.getByText("Incorrect")).toHaveClass("answer-wrong");
});

test("the last line of a question leads to feedback on it, before and after the answer", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  const lastLine = () => document.querySelector(".question-card")?.lastChild;
  const address = () => decodeURIComponent(feedbackLink().href);

  expect(lastLine()).toBe(feedbackLink());
  expect(address()).toContain("What+color+is+the+sky?");
  await user.click(choice(/Red/));
  expect(lastLine()).toBe(feedbackLink());

  await user.click(button("Next question"));
  expect(address()).toContain("Which+are+even?");
});

test("an answer brings its explanation, closed, and so does a look back", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  const why = () => screen.getByText("The reason for: What color is the sky?");
  await user.keyboard("e");
  expect(explanation()).toBeNull();

  await user.click(choice(/Red/));
  expect(
    screen.getByRole("heading", { name: "Explanation", level: 2 }),
  ).toBeVisible();
  expect(why()).not.toBeVisible();

  await user.keyboard("e");
  expect(why()).toBeVisible();
  const link = screen.getByRole("link", { name: "The page" });
  expect(link).toBeVisible();
  expect(link).toHaveAttribute("href", "https://example.com/page");
  await user.keyboard("e");
  expect(why()).not.toBeVisible();

  // The focus is still on "Next question", so Enter goes on.
  await user.keyboard("e{Enter}");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Question 2 of 3",
  );
  expect(explanation()).toBeNull();
  await user.click(checkbox(/Two/)); // Not submitted yet.
  expect(explanation()).toBeNull();
  await user.keyboard("{ArrowLeft}");
  expect(why()).not.toBeVisible();
  await user.keyboard("e");
  expect(why()).toBeVisible();
});

test("a quiz from before there were explanations shows the bank's, and is saved as it was", async () => {
  const user = userEvent.setup();
  const saved = request.questions.map((question) => ({
    ...question,
    explanation: undefined,
    sources: undefined,
  }));
  const older = { ...request, questions: saved };
  await writeQuiz(null, startQuiz("quiz-1", STARTED_AT, older));
  // The second question has another text by now, so its new explanation may not fit.
  const questions = bank.questions.map((question) =>
    question === even ? { ...even, prompt: "Which are odd?" } : question,
  );
  vi.stubGlobal("fetch", async () => Response.json({ ...bank, questions }));
  renderPage();
  await screen.findByRole("heading", { name: "Question 1 of 3" });

  await user.click(choice(/Red/));
  await vi.waitFor(() =>
    expect(explanation()).toBe("The reason for: What color is the sky?"),
  );
  await user.click(button("Next question"));
  await user.keyboard("4{Enter}");
  expect(status()).toHaveTextContent("Incorrect");
  expect(explanation()).toBeNull();
  await user.keyboard("{Enter}2{Enter}");

  // The results get the same explanations.
  expect(screen.getByText(/^Explained:/)).toHaveTextContent(
    "Explained: What color is the sky? The sun is cold.",
  );
  expect((await readQuiz(null, "practice"))?.questions).toEqual(saved);
});

test("an answer scrolls to the line of its explanation, then to what it marked, and then to the button", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await answerSky(user);
  await user.click(checkbox(/Two/));
  await user.click(checkbox(/Three/));
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
  await user.click(button("Submit"));

  // If not all of it fits, the last ones are in view: most of all what was missed.
  expect(scroll.mock.contexts).toEqual([
    document.querySelector(".explanation"),
    checkbox(/Three/).closest("label"),
    checkbox(/Two/).closest("label"),
    checkbox(/Four/).closest("label"),
    button("Next question"),
  ]);
});
