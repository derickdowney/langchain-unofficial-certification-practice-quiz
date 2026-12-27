import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { startQuiz } from "@/features/take_quiz/logic";
import { readQuiz, writeQuiz } from "@/features/take_quiz/store";
import {
  STARTED_AT,
  answerSky,
  arrows,
  button,
  checkbox,
  choice,
  even,
  heading,
  refresh,
  renderPage,
  renderQuiz,
  request,
  sky,
  status,
  startEachTestAfresh,
} from "@/features/take_quiz/test-helpers";
import { saveAttempt } from "@/shared/attempts/store";
import { recordAction } from "@/shared/telemetry";

vi.mock("@/shared/telemetry");

// The real one, watched, so that tests can count the saves.
vi.mock(import("@/shared/attempts/store"), async (original) => {
  const actual = await original();
  return { saveAttempt: vi.fn(actual.saveAttempt) };
});

startEachTestAfresh();

beforeEach(() => {
  vi.mocked(recordAction).mockClear();
  vi.mocked(saveAttempt).mockClear();
});

const recorded = () => vi.mocked(recordAction).mock.calls.map(([name]) => name);

test("the arrows lead back through the quiz, and forward again as far as it has got", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  expect(button("Back")).toBeDisabled();
  expect(button("Forward to question 2")).toBeDisabled();
  await answerSky(user);
  await user.keyboard("42{Enter}{Enter}"); // Two and Four
  expect(arrows()).toEqual(["Back to question 2"]);

  await user.click(button("Back to question 2"));
  expect(heading("Question 2 of 3")).toHaveFocus(); // Not "Next question", which is further down.
  expect(arrows()).toEqual(["Back to question 1", "Forward to question 3"]);
  expect(status()).toHaveTextContent(/^Correct$/);
  expect(checkbox(/^Two Your answer: correct$/)).toBeChecked();

  await user.keyboard("{ArrowLeft}{ArrowLeft}"); // Nothing comes before question 1.
  expect(heading("Question 1 of 3")).toHaveFocus();
  expect(arrows()).toEqual(["Forward to question 2"]);
  expect(choice(/^Blue Your answer: correct$/)).toBeDisabled();

  await user.keyboard("{ArrowRight}");
  expect(heading("Question 2 of 3")).toHaveFocus();
  await user.click(button("Forward to question 3"));
  expect(heading("Question 3 of 3")).toHaveFocus();
  expect(status()).toBeEmptyDOMElement();
  await user.keyboard("{ArrowRight}"); // This one has no answer yet.
  expect(heading("Question 3 of 3")).toBeInTheDocument();
  expect(arrows()).toEqual(["Back to question 2"]);
});

test("each arrow shows its key and a name, and on the results also where it leads", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  for (const [label, name, key] of [
    ["Back", "Back", "ArrowLeft"],
    ["Forward to question 2", "Forward", "ArrowRight"],
  ]) {
    const arrow = button(label);
    expect(arrow).toHaveTextContent(new RegExp(`^${name}$`));
    expect(arrow).toHaveAttribute("aria-keyshortcuts", key);
    expect(arrow.querySelector("kbd svg")).not.toBeNull();
  }

  // There, a link leads back to the start.
  await user.keyboard("1{Enter}42{Enter}{Enter}2{Enter}");
  expect(button("Back to question 3")).toHaveTextContent(
    /^Back to question 3$/,
  );
});

test("→ also goes on from an answer, like Enter, up to the results", async () => {
  const user = userEvent.setup();
  await renderQuiz();

  await user.keyboard("1");
  expect(arrows()).toEqual(["Forward to question 2"]);
  await user.keyboard("{ArrowRight}");
  expect(heading("Question 2 of 3")).toHaveFocus();
  await user.keyboard("4{ArrowRight}"); // Ticked, but not submitted.
  expect(heading("Question 2 of 3")).toBeInTheDocument();
  await user.keyboard("2{Enter}");
  await user.click(button("Forward to question 3"));
  expect(heading("Question 3 of 3")).toHaveFocus();
  await user.keyboard("2");
  expect(arrows()).toEqual(["Back to question 2", "Forward to the results"]);
  await user.keyboard("{ArrowRight}");

  expect(screen.getByText("Finished with [[1],[0,2],[1]]")).toBeInTheDocument();
  expect(recorded()).toEqual([
    "quiz.answer",
    "quiz.answer",
    "quiz.answer",
    "quiz.finish",
  ]);
  expect(saveAttempt).toHaveBeenCalledOnce();
});

test("looking back changes nothing, and Next question leads forward too", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await answerSky(user);
  await user.keyboard("42{Enter}{Enter}");
  const before = await readQuiz("practice");

  await user.keyboard("{ArrowLeft}{ArrowLeft}");
  await user.keyboard("2"); // Too late for another answer.
  expect(choice(/^Green$/)).toBeDisabled();
  await user.click(button("Next question"));
  expect(heading("Question 2 of 3")).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(heading("Question 3 of 3")).toHaveFocus();
  expect(await readQuiz("practice")).toEqual(before);
  expect(recorded()).toEqual(["quiz.answer", "quiz.answer"]);

  await user.keyboard("2{Enter}"); // The quiz goes on as usual.
  expect(screen.getByText("Finished with [[1],[0,2],[1]]")).toBeInTheDocument();
});

test("the ticks of the current question survive a look back, but not the next question", async () => {
  const user = userEvent.setup();
  const again = { ...even, id: "again", prompt: "Which are even again?" };
  const questions = [sky, even, again];
  await writeQuiz(startQuiz("quiz-1", STARTED_AT, { ...request, questions }));
  renderPage();
  await screen.findByRole("heading", { name: "Question 1 of 3" });
  await answerSky(user);

  await user.click(checkbox(/Two/));
  await user.keyboard("{ArrowLeft}{ArrowRight}");
  expect(checkbox(/Two/)).toBeChecked();
  await user.click(checkbox(/Four/));
  await user.click(button("Submit"));
  expect(status()).toHaveTextContent(/^Correct$/);

  await user.click(button("Next question"));
  expect(checkbox(/Two/)).not.toBeChecked();
  expect(button("Submit")).toBeDisabled();
});

test("the arrows also lead from the results to the questions and back", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await answerSky(user);
  await user.keyboard("42{Enter}{Enter}2{Enter}");
  const results = "Finished with [[1],[0,2],[1]]";
  expect(screen.getByText(results)).toBeInTheDocument();
  expect(arrows()).toEqual(["Back to question 3"]);

  await user.keyboard("{ArrowLeft}");
  expect(heading("Question 3 of 3")).toHaveFocus();
  expect(arrows()).toEqual(["Back to question 2", "Forward to the results"]);
  await user.keyboard("{ArrowRight}");
  expect(screen.getByText(results)).toBeInTheDocument();
  await user.keyboard("{ArrowLeft}");
  await user.click(button("See results"));

  expect(screen.getByText(results)).toBeInTheDocument();
  expect(recorded().filter((name) => name === "quiz.finish")).toHaveLength(1);
  expect(saveAttempt).toHaveBeenCalledOnce();
});

test("a refresh during a look back opens the current question", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await answerSky(user);
  await user.keyboard("{ArrowLeft}");
  expect(heading("Question 1 of 3")).toBeInTheDocument();

  await refresh("Question 2 of 3");
});
