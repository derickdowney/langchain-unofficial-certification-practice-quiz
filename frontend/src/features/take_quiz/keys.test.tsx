import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import {
  answerSky,
  button,
  checkbox,
  choice,
  heading,
  renderQuiz,
  status,
  startEachTestAfresh,
} from "@/features/take_quiz/test-helpers";
import { recordAction } from "@/shared/telemetry";

vi.mock("@/shared/telemetry");

startEachTestAfresh();

beforeEach(() => {
  vi.mocked(recordAction).mockClear();
});

const recorded = () => vi.mocked(recordAction).mock.calls.map(([name]) => name);

test("the arrow keys move between choices without submitting one", async () => {
  const user = userEvent.setup();
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
  await renderQuiz();

  await user.tab();
  expect(choice(/Blue/)).toHaveFocus();
  await user.keyboard("{ArrowDown}{ArrowDown}");
  expect(choice(/Pink/)).toHaveFocus();
  expect(scroll.mock.contexts.at(-1)).toBe(choice(/Pink/));
  await user.keyboard("{ArrowDown}{ArrowDown}");
  expect(choice(/Blue/)).toHaveFocus();
  await user.keyboard("{ArrowUp}");
  expect(choice(/Red/)).toHaveFocus();
  expect(status()).toBeEmptyDOMElement();

  await user.keyboard("{Enter}");
  expect(status()).toHaveTextContent("Incorrect");
  expect(choice(/^Red Your answer: incorrect$/)).toBeInTheDocument();
  expect(button("Next question")).toHaveFocus();
});

test("each choice shows its number, which is also its key", async () => {
  await renderQuiz();
  for (const [name, key] of [
    ["Blue", "1"],
    ["Green", "2"],
    ["Pink", "3"],
    ["Red", "4"],
  ]) {
    const shown = choice(new RegExp(`^${name}$`));
    expect(shown).toHaveTextContent(new RegExp(`^${key}${name}$`));
    expect(shown).toHaveAttribute("aria-keyshortcuts", key);
  }
});

test("a choice's number answers, and then Enter or Space moves on", async () => {
  const user = userEvent.setup();
  await renderQuiz();

  await user.keyboard("{Enter}");
  await user.keyboard(" ");
  expect(heading("Question 1 of 3")).toBeInTheDocument();
  await user.keyboard("1");
  expect(status()).toHaveTextContent(/^Correct$/);
  expect(choice(/^Blue Your answer: correct$/)).toBeDisabled();

  // As after a click on an empty part of the page.
  button("Next question").blur();
  await user.keyboard("{Enter}");
  expect(heading("Question 2 of 3")).toHaveFocus();

  await user.keyboard("42{Enter}"); // Two and Four
  expect(status()).toHaveTextContent(/^Correct$/);
  button("Next question").blur();
  await user.keyboard(" ");
  expect(heading("Question 3 of 3")).toHaveFocus();
});

test("Enter on the focused button moves on exactly once, up to the results", async () => {
  const user = userEvent.setup();
  await renderQuiz();

  await user.keyboard("1");
  expect(button("Next question")).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(heading("Question 2 of 3")).toHaveFocus();
  expect(status()).toBeEmptyDOMElement();

  await user.keyboard("42{Enter}");
  expect(button("Next question")).toHaveFocus();
  await user.keyboard("{Enter}");
  await user.keyboard("2"); // False
  expect(button("See results")).toHaveFocus();
  await user.keyboard("{Enter}");

  expect(screen.getByText("Finished with [[1],[0,2],[1]]")).toBeInTheDocument();
  expect(recorded()).toEqual([
    "quiz.answer",
    "quiz.answer",
    "quiz.answer",
    "quiz.finish",
  ]);
});

test("a number without a choice in its place does nothing", async () => {
  const user = userEvent.setup();
  await renderQuiz();

  await user.keyboard("50");

  expect(status()).toBeEmptyDOMElement();
  expect(choice(/^Blue$/)).toBeEnabled();
});

test("in multiple select, the number keys tick and untick, and Enter submits", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await answerSky(user);
  expect(checkbox(/Two/)).toHaveAttribute("aria-keyshortcuts", "4");

  await user.keyboard("{Enter}"); // Nothing is ticked yet.
  expect(status()).toBeEmptyDOMElement();
  await user.keyboard("4");
  expect(checkbox(/Two/)).toBeChecked();
  await user.keyboard("4");
  expect(checkbox(/Two/)).not.toBeChecked();
  await user.keyboard("42");
  expect(status()).toBeEmptyDOMElement();
  await user.keyboard("{Enter}");

  expect(status()).toHaveTextContent(/^Correct$/);
});

test("on a focused checkbox, Space ticks it and Enter submits once", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await answerSky(user);
  await user.tab();
  expect(checkbox(/Three/)).toHaveFocus();

  await user.keyboard(" ");
  expect(checkbox(/Three/)).toBeChecked();
  await user.keyboard("{Enter}");

  expect(status()).toHaveTextContent("Incorrect");
  expect(recorded()).toEqual(["quiz.answer", "quiz.answer"]);
});

test("a number with Shift, Ctrl, Alt or Cmd does nothing, and a held key acts once", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await answerSky(user);

  for (const modifier of ["Shift", "Control", "Alt", "Meta"]) {
    await user.keyboard(`{${modifier}>}4{/${modifier}}`);
  }
  expect(checkbox(/Two/)).not.toBeChecked();

  // Held down: the second keydown is a repeat, which would untick it again.
  await user.keyboard("{4>2/}");
  expect(checkbox(/Two/)).toBeChecked();
});

test("a number does nothing while the focus is outside the question", async () => {
  const user = userEvent.setup();
  await renderQuiz(<button type="button">Elsewhere</button>);

  button("Elsewhere").focus();
  await user.keyboard("1");

  expect(status()).toBeEmptyDOMElement();
});

test("the keys do nothing while a dialog is open", async () => {
  const user = userEvent.setup();
  await renderQuiz(<dialog open>A notice</dialog>);
  expect(heading("Question 1 of 3")).toHaveFocus();

  await user.keyboard("1");

  expect(status()).toBeEmptyDOMElement();
});
