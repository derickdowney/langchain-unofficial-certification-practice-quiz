// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { StrictMode, type ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  startQuiz,
  type Quiz,
  type QuizRequest,
} from "@/features/take_quiz/logic";
import { readQuiz, writeQuiz } from "@/features/take_quiz/store";
import { saveAttempt } from "@/shared/attempts/store";
import { withDatabase } from "@/shared/database";
import { TakeQuizPage } from "@/features/take_quiz/TakeQuizPage";
import {
  BANK_FORMAT,
  type BankQuestion,
  type QuestionBank,
  type QuestionType,
} from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";
import { recordAction } from "@/shared/telemetry";
import { useShortcuts } from "@/shared/ui/useShortcuts";

/** When the test quizzes start. */
const STARTED_AT = "2026-12-16T21:43:42.000Z";

vi.mock("@/shared/telemetry");
// The real one, watched, so that tests can count the saves.
vi.mock(import("@/shared/attempts/store"), async (original) => {
  const actual = await original();
  return { saveAttempt: vi.fn(actual.saveAttempt) };
});

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // An empty database for each test.
  vi.stubGlobal("fetch", () => Promise.reject(Error("The API is down")));
  vi.mocked(recordAction).mockClear();
  vi.mocked(saveAttempt).mockClear();
});

afterEach(async () => {
  vi.restoreAllMocks();
  await readQuiz("practice"); // Waits for the last write, so it can't land in the next test's database.
});

function question(
  prompt: string,
  type: QuestionType,
  choices: Record<string, boolean>,
): BankQuestion {
  return {
    id: prompt,
    revision_id: 1,
    type,
    section: "build",
    topic: ["Course"],
    prompt,
    choices: Object.entries(choices).map(([text, correct], id) => ({
      id,
      text,
      correct,
    })),
    explanation: `The reason for: ${prompt}`,
    sources: ["[The page](https://example.com/page)"],
    tags: [],
  };
}

const bank: QuestionBank = {
  format: BANK_FORMAT,
  version: "a",
  topics: [["Course"]],
  questions: [
    question("The sun is cold.", "true_false", { True: false, False: true }),
    question("What color is the sky?", "single_choice", {
      Red: false,
      Blue: true,
      Green: false,
      Pink: false,
    }),
    question("Which are even?", "multiple_select", {
      Two: true,
      Three: false,
      Four: true,
      Five: false,
    }),
  ],
};

/** The question with its choices in the order given. */
function shown(question: BankQuestion, order: string[]): BankQuestion {
  const choice = (text: string) =>
    question.choices.find((other) => other.text === text)!;
  return { ...question, choices: order.map(choice) };
}

const [sun, sky, even] = bank.questions;

/** As the setup screen would send it: sky, even numbers, sun, with the choices mixed. */
const request: QuizRequest = {
  mode: "practice",
  bank,
  settings: DEFAULT_SETTINGS,
  questions: [
    shown(sky, ["Blue", "Green", "Pink", "Red"]),
    shown(even, ["Three", "Four", "Five", "Two"]),
    sun,
  ],
};

const renderResults = (quiz: Quiz) => (
  <>
    <p>Finished with {JSON.stringify(quiz.answers)}</p>
    <p>
      Explained:{" "}
      {quiz.questions
        .filter(({ explanation }) => explanation)
        .map(({ prompt }) => prompt)
        .join(" ")}
    </p>
  </>
);

/**
 * A quiz page, at `/quiz` or `/exam`, reading the saved quiz. Each call is a new page load:
 * rendering again acts as a refresh. `alongside` is shown next to the page.
 */
function renderPage(alongside?: ReactNode, path = "/quiz") {
  const client = new QueryClient();
  renderHook(useShortcuts); // As App does.
  return render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/" element={<p>The start page</p>} />
            <Route
              path="/quiz"
              element={
                <TakeQuizPage mode="practice" renderResults={renderResults} />
              }
            />
            <Route
              path="/exam"
              element={
                <TakeQuizPage mode="exam" renderResults={renderResults} />
              }
            />
          </Routes>
        </MemoryRouter>
        {alongside}
      </QueryClientProvider>
    </StrictMode>,
  );
}

/** Saves a new quiz of `bank`, as "Start quiz" does, and opens it. */
async function renderQuiz(alongside?: ReactNode): Promise<Quiz> {
  const quiz = startQuiz("quiz-1", STARTED_AT, request);
  await writeQuiz(quiz);
  renderPage(alongside);
  await screen.findByRole("heading", { name: "Question 1 of 3" });
  return quiz;
}

/** Closes the page, then opens it again from the saved quiz. */
async function refresh(question: string, path = "/quiz") {
  cleanup();
  renderPage(undefined, path);
  expect(screen.getByText("Loading your quiz…")).toBeInTheDocument();
  await screen.findByRole("heading", { name: question });
}

const button = (name: string) => screen.getByRole("button", { name });
// In single choice and true/false questions, each choice is a button.
const choice = (name: RegExp) => screen.getByRole("button", { name });
const checkbox = (name: RegExp) => screen.getByRole("checkbox", { name });
const heading = (name: string) => screen.getByRole("heading", { name });
const status = () => screen.getByRole("status");
/** Where the arrows at the bottom lead right now, from left to right. The others are disabled. */
const arrows = () =>
  screen
    .queryAllByRole("button", { name: /^(Back|Forward)/ })
    .filter((arrow) => !arrow.matches(":disabled"))
    .map((arrow) => arrow.getAttribute("aria-label"));
/** The text of the explanation, or null if there is none on the page. */
const explanation = () =>
  document.querySelector(".explanation .markdown")?.textContent ?? null;
const recorded = () => vi.mocked(recordAction).mock.calls.map(([name]) => name);

async function answerSky(user: ReturnType<typeof userEvent.setup>) {
  await user.click(choice(/Blue/));
  await user.click(button("Next question"));
}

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

// The classes matter too: global.css gives each its color, and its check mark or cross.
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
  await writeQuiz(startQuiz("quiz-1", STARTED_AT, older));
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
  expect((await readQuiz("practice"))?.questions).toEqual(saved);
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

test("records each answer and the finish once", async () => {
  const user = userEvent.setup();
  await renderQuiz();
  await answerSky(user);
  await user.click(screen.getByRole("checkbox", { name: /Two/ }));
  await user.click(button("Submit")); // Wrong: Four is even too.
  await user.click(button("Next question"));
  await user.click(choice(/False/));
  await user.click(button("See results"));

  const calls = vi.mocked(recordAction).mock.calls;
  expect(calls.map(([name]) => name)).toEqual([
    "quiz.answer",
    "quiz.answer",
    "quiz.answer",
    "quiz.finish",
  ]);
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
  expect(recorded().filter((name) => name === "quiz.finish")).toHaveLength(1);
  // Saved once, on "See results", and not again by the refresh.
  expect(saveAttempt).toHaveBeenCalledOnce();
  await vi.mocked(saveAttempt).mock.results[0].value;
  const attempts = await withDatabase((db) => db.getAll("attempts"));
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

  expect(saveAttempt).not.toHaveBeenCalled();
});

test("without a saved quiz, the page goes to the start", async () => {
  renderPage();
  expect(await screen.findByText("The start page")).toBeInTheDocument();
});

test("a saved quiz in another format counts as none", async () => {
  await withDatabase((db) =>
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
