import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { startQuiz } from "@/features/take_quiz/logic";
import { writeQuiz } from "@/features/take_quiz/store";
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
  status,
  sun,
  startEachTestAfresh,
} from "@/features/take_quiz/test-helpers";
import { saveAttempt } from "@/shared/attempts/store";
import { withDatabase } from "@/shared/database";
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

test("the last question leads to the results, with every answer", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await answerSky(user);
  await user.click(screen.getByRole("checkbox", { name: /Two/ }));
  await user.click(screen.getByRole("checkbox", { name: /Four/ }));
  await user.click(button("Submit"));
  expect(status()).toHaveTextContent(/^Correct$/);
  await user.click(button("Next question"));

  await user.click(choice(/False/));
  await user.click(button("See results"));

  expect(screen.getByText("Finished with [[1],[0,2],[1]]")).toBeInTheDocument();
});

test("records each answer and the finish once", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await answerSky(user);
  await user.click(screen.getByRole("checkbox", { name: /Two/ }));
  await user.click(button("Submit")); // Wrong: Four is even too.
  await user.click(button("Next question"));
  await user.click(choice(/False/));
  await user.click(button("See results"));

  expect(await recorded()).toEqual([
    "quiz.answer",
    "quiz.answer",
    "quiz.answer",
    "quiz.finish",
  ]);
  const { calls } = vi.mocked(recordAction).mock;
  const quiz = {
    "quiz.id": "quiz-1",
    "quiz.mode": "practice",
    "quiz.order": "shuffled",
    "quiz.topics": "all",
    "quiz.tags": "all",
    "quiz.only": "all",
    "quiz.question_count": 3,
    "bank.version": "a",
  };
  expect(calls[0][1]).toEqual({
    ...quiz,
    "question.id": "What color is the sky?",
    "question.revision_id": 1,
    "question.type": "single_choice",
    "question.section": "build",
    "answer.correct": true,
  });
  expect(calls[1][1]).toEqual({
    ...quiz,
    "question.id": "Which are even?",
    "question.revision_id": 1,
    "question.type": "multiple_select",
    "question.section": "build",
    "answer.correct": false,
  });
  expect(calls[2][1]).toMatchObject(quiz);
  expect(calls[3][1]).toEqual({
    ...quiz,
    "quiz.correct_count": 2,
    "quiz.score_percent": 66,
  });
});

test("a refresh keeps the question, the order of its choices and its answer", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await answerSky(user);
  await refresh("Question 2 of 3");
  const order = () =>
    screen
      .getAllByRole("checkbox")
      .map((box) => box.closest("label")?.textContent);
  expect(order()).toEqual(["1Three", "2Four", "3Five", "4Two"]);

  await user.click(checkbox(/Two/));
  await user.click(checkbox(/Three/));
  await user.click(button("Submit"));
  await refresh("Question 2 of 3");

  expect(status()).toHaveTextContent("Incorrect");
  expect(checkbox(/^Two Your answer: correct$/)).toBeChecked();
  expect(checkbox(/^Three Your answer: incorrect$/)).toBeChecked();
  expect(checkbox(/^Four Correct answer you missed$/)).not.toBeChecked();
  expect(checkbox(/^Five$/)).not.toBeChecked();
  await user.click(button("Next question"));
  expect(heading("Question 3 of 3")).toBeInTheDocument();
});

test("a refresh after the last question shows the results again", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await answerSky(user);
  await user.keyboard("42{Enter}");
  await user.click(button("Next question"));
  await user.click(choice(/False/));
  await user.click(button("See results"));
  cleanup();

  renderPage();

  expect(
    await screen.findByText("Finished with [[1],[0,2],[1]]"),
  ).toBeInTheDocument();
  expect(
    (await recorded()).filter((name) => name === "quiz.finish"),
  ).toHaveLength(1);
  // Saved once, on "See results", and not again by the refresh.
  expect(saveAttempt).toHaveBeenCalledOnce();
  await vi.mocked(saveAttempt).mock.results[0].value;
  const attempts = await withDatabase(null, (db) => db.getAll("attempts"));
  expect(attempts).toMatchObject([
    {
      id: "quiz-1",
      mode: "practice",
      started_at: STARTED_AT,
      answers: [
        { question_id: sky.id, selected: [1], correct: true },
        { question_id: even.id, selected: [0, 2] },
        { question_id: sun.id, selected: [1], correct: true },
      ],
    },
  ]);
});

test("an unfinished quiz saves no attempt", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await answerSky(user);

  expect(await recorded()).toEqual(["quiz.answer"]);
  expect(saveAttempt).not.toHaveBeenCalled();
});

test("without a saved quiz, the page goes to the start", async () => {
  renderPage();
  expect(await screen.findByText("The start page")).toBeInTheDocument();
});

test("a saved quiz in another format counts as none", async () => {
  await withDatabase(null, (db) =>
    db.put(
      "quizzes",
      { format: 0, quiz: startQuiz("old", STARTED_AT, request) },
      "practice",
    ),
  );
  renderPage();
  expect(await screen.findByText("The start page")).toBeInTheDocument();
});

/** The same questions in an exam. */
async function renderExam() {
  await writeQuiz(
    null,
    startQuiz("exam-1", STARTED_AT, { ...request, mode: "exam" }),
  );
  renderPage(undefined, "/exam");
  await screen.findByRole("heading", { name: "Question 1 of 3" });
}

/** Nothing on the page says whether the answer was right, or why. */
function expectNoFeedback() {
  expect(status()).toBeEmptyDOMElement();
  expect(document.querySelector(".explanation")).toBeNull();
  expect(document.body).not.toHaveTextContent(/explanation|reason|learn more/i);
  expect(document.body).not.toHaveTextContent(/correct|missed/i);
  expect(
    document.querySelector(
      ".choice-right, .choice-wrong, .choice-missed, .answer-right, .answer-wrong",
    ),
  ).toBeNull();
}

test.each([
  ["wrong, right, wrong", ["4", "42{Enter}", "1"], "[[0],[0,2],[0]]"],
  ["right, wrong, right", ["1", "4{Enter}", "2"], "[[1],[0],[1]]"],
])(
  "an exam says nothing about right or wrong: %s",
  async (_name, keys, answers) => {
    const user = userEvent.setup();
    await renderExam();

    for (const [i, key] of keys.entries()) {
      expect(heading(`Question ${i + 1} of 3`)).toBeInTheDocument();
      await user.keyboard(key);
      expect(screen.getAllByText("Your answer").length).toBeGreaterThan(0);
      expectNoFeedback();
      await user.keyboard("{Enter}"); // "Next question" has the focus.
    }

    expect(screen.getByText(`Finished with ${answers}`)).toBeInTheDocument();
  },
);

test("an exam keeps an answer, still locked, through a refresh before Next", async () => {
  const user = userEvent.setup();
  await renderExam();
  await user.keyboard("1");

  await refresh("Question 1 of 3", "/exam");

  expect(choice(/^Blue Your answer$/)).toBeDisabled();
  expect(choice(/^Red$/)).toBeDisabled();
  expectNoFeedback();
  await user.click(button("Next question"));
  expect(heading("Question 2 of 3")).toBeInTheDocument();
});

test("an exam has no way back", async () => {
  const user = userEvent.setup();
  await renderExam();
  await user.keyboard("1{Enter}");

  expect(screen.queryByRole("button", { name: /^(Back|Forward)/ })).toBeNull();
  await user.keyboard("{ArrowLeft}");
  expect(heading("Question 2 of 3")).toBeInTheDocument();
});
