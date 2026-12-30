// The same quiz, open in another tab too. That tab is only its writes to the browser's database here.
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import {
  answerQuestion,
  nextQuestion,
  startQuiz,
  type Quiz,
} from "@/features/take_quiz/logic";
import { readQuiz, writeQuiz } from "@/features/take_quiz/store";
import {
  STARTED_AT,
  answerSky,
  button,
  checkbox,
  choice,
  even,
  heading,
  recorded,
  refresh,
  renderPage,
  renderQuiz,
  request,
  sky,
  startEachTestAfresh,
} from "@/features/take_quiz/test-helpers";
import { saveAttempt } from "@/shared/attempts/store";
import { recordAction } from "@/shared/telemetry";

vi.mock("@/shared/telemetry");
vi.mock("@/shared/attempts/store");

startEachTestAfresh();

beforeEach(() => {
  vi.mocked(recordAction).mockClear();
  vi.mocked(saveAttempt).mockClear();
});

async function inAnotherTab(...steps: ((quiz: Quiz) => Quiz)[]) {
  const quiz = await readQuiz(null, "practice");
  await writeQuiz(
    null,
    steps.reduce((current, step) => step(current), quiz!),
  );
}

const pick =
  (...selected: number[]) =>
  (quiz: Quiz) =>
    answerQuestion(quiz, selected, STARTED_AT);

/** Shows this tab again, after a look at another one. Then it waits until the page would show a change. */
async function comeBack() {
  window.dispatchEvent(new Event("visibilitychange"));
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
}

const notice = () => screen.queryByRole("alert")?.textContent;

test("an answer from another tab counts, and this tab says so and goes on from there", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await inAnotherTab(pick(1), nextQuestion, pick(0, 2), nextQuestion);

  await user.click(choice(/Red/));

  await screen.findByRole("heading", { name: "Question 3 of 3" });
  const text = "An answer was already submitted for question 1 in another tab.";
  expect(notice()).toBe(text);
  expect(await recorded()).toEqual([]);
  expect((await readQuiz(null, "practice"))?.answers).toEqual([[1], [0, 2]]);

  // This one counts. The notice stays until the next page, so that nothing moves under the mouse.
  await user.keyboard("2");
  expect(await recorded()).toEqual(["quiz.answer"]);
  expect(notice()).toBe(text);
  await user.click(button("See results"));
  expect(screen.getByText("Finished with [[1],[0,2],[1]]")).toBeInTheDocument();
  expect(notice()).toBeUndefined();
  expect(await recorded()).toEqual(["quiz.answer", "quiz.finish"]);
  expect(saveAttempt).toHaveBeenCalledOnce();
});

test("if the question is still on screen, it shows the answer from the other tab", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await inAnotherTab(pick(2));

  await user.click(choice(/Red/));

  await screen.findByRole("alert");
  expect(heading("Question 1 of 3")).toBeInTheDocument();
  expect(choice(/^Green Your answer: incorrect$/)).toBeInTheDocument();
  expect(choice(/^Red$/)).toBeInTheDocument();
  expect(await recorded()).toEqual([]);

  // The next question still says so, in case Enter came right after the answer.
  await user.keyboard("{Enter}");
  expect(heading("Question 2 of 3")).toBeInTheDocument();
  expect(notice()).toMatch(/submitted for question 1 /);
  await user.keyboard("4{Enter}{Enter}");
  expect(heading("Question 3 of 3")).toBeInTheDocument();
  expect(notice()).toBeUndefined();
});

test("a step that another tab has already taken needs no words, and isn't recorded twice", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await user.click(choice(/Blue/));
  await inAnotherTab(nextQuestion);
  await user.click(button("Next question"));
  expect(heading("Question 2 of 3")).toBeInTheDocument();
  expect(await recorded()).toEqual(["quiz.answer"]);

  await user.keyboard("42{Enter}{Enter}2");
  await inAnotherTab(nextQuestion);
  await user.click(button("See results"));

  expect(screen.getByText("Finished with [[1],[0,2],[1]]")).toBeInTheDocument();
  expect(notice()).toBeUndefined();
  expect(await recorded()).toEqual(Array(3).fill("quiz.answer"));
  expect(saveAttempt).not.toHaveBeenCalled(); // The other tab has saved it.
});

test("a new quiz from another tab takes the place of the one here", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await answerSky(user);
  const questions = [even, sky];
  const later = "2026-12-16T21:50:00.000Z";
  await writeQuiz(null, startQuiz("quiz-2", later, { ...request, questions }));

  await user.keyboard("4{Enter}");

  await screen.findByRole("heading", { name: "Question 1 of 2" });
  expect(notice()).toBe(
    "You started this quiz in another tab. It replaced the one that was open here.",
  );
  expect(checkbox(/Two/)).not.toBeChecked();
  expect(await readQuiz(null, "practice")).toMatchObject({
    id: "quiz-2",
    answers: [],
  });
});

test("a tab that the visitor comes back to is already up to date", async () => {
  const user = userEvent.setup();
  const again = { ...even, id: "again", prompt: "Which are even again?" };
  const questions = [sky, even, again];
  await writeQuiz(
    null,
    startQuiz("quiz-1", STARTED_AT, { ...request, questions }),
  );
  renderPage();
  await screen.findByRole("heading", { name: "Question 1 of 3" });
  await answerSky(user);
  await user.click(checkbox(/Two/));

  await comeBack(); // Nothing has happened in the meantime.
  expect(heading("Question 2 of 3")).toBeInTheDocument();
  expect(checkbox(/Two/)).toBeChecked();

  await inAnotherTab(pick(0, 2), nextQuestion);
  await comeBack();
  expect(heading("Question 3 of 3")).toBeInTheDocument();
  expect(checkbox(/Two/)).not.toBeChecked();
  expect(notice()).toBeUndefined();
});

test("the results stay, even if a new quiz starts in another tab", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await user.keyboard("1{Enter}42{Enter}{Enter}2{Enter}");
  const results = "Finished with [[1],[0,2],[1]]";
  expect(screen.getByText(results)).toBeInTheDocument();
  await recorded(); // Saved.
  await writeQuiz(
    null,
    startQuiz("quiz-2", "2026-12-16T21:50:00.000Z", request),
  );

  await comeBack();
  expect(screen.getByText(results)).toBeInTheDocument();

  await refresh("Question 1 of 3");
});

test("where nothing can be saved, the quiz goes on from memory up to the results", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  vi.stubGlobal("indexedDB", undefined);

  await user.keyboard("1{Enter}42{Enter}{Enter}2{Enter}");

  expect(screen.getByText("Finished with [[1],[0,2],[1]]")).toBeInTheDocument();
  expect(notice()).toBeUndefined();
  expect(await recorded()).toEqual([
    ...Array(3).fill("quiz.answer"),
    "quiz.finish",
  ]);
  expect(saveAttempt).toHaveBeenCalledOnce();
});
