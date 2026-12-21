// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { StrictMode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ContinueQuiz } from "@/features/take_quiz/ContinueQuiz";
import { startQuiz, type Quiz } from "@/features/take_quiz/logic";
import { readQuiz, writeQuiz } from "@/features/take_quiz/store";
import { useSavedQuiz } from "@/features/take_quiz/useSavedQuiz";
import { useStartQuiz } from "@/features/take_quiz/useStartQuiz";
import type { QuestionBank } from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";
import { recordAction } from "@/shared/telemetry";

vi.mock("@/shared/telemetry");

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // An empty database for each test.
  vi.mocked(recordAction).mockClear();
});

afterEach(async () => {
  await readQuiz(); // Waits for the last write, so it can't land in the next test's database.
});

const bank: QuestionBank = {
  format: 1,
  version: "a",
  topics: [["Course"]],
  questions: ["one", "two", "three"].map((id) => ({
    id,
    revision_id: 1,
    type: "true_false",
    section: "build",
    topic: ["Course"],
    prompt: id,
    choices: [
      { id: 0, text: "True", correct: true },
      { id: 1, text: "False", correct: false },
    ],
    tags: [],
  })),
};

const request = {
  bank,
  settings: DEFAULT_SETTINGS,
  questions: bank.questions,
};

/** An earlier quiz, at question 2 of 3, with one answer. */
const earlier: Quiz = {
  ...startQuiz("earlier", request),
  answers: [[0]],
  position: 1,
};

function StartPage() {
  const start = useStartQuiz();
  return (
    <>
      <ContinueQuiz />
      <button type="button" onClick={() => start(request)}>
        Start
      </button>
    </>
  );
}

function QuizPage() {
  const { quiz } = useSavedQuiz();
  return <p>Quiz {quiz?.id}</p>;
}

function Where() {
  return <p>At {useLocation().pathname}</p>;
}

function renderStart() {
  const client = new QueryClient();
  render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <Routes>
            <Route path="/" element={<StartPage />} />
            <Route path="/quiz" element={<QuizPage />} />
          </Routes>
          <Where />
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>,
  );
  return client;
}

/** Renders the start page and waits until it has read the saved quiz. */
async function renderStartAndRead() {
  const client = renderStart();
  await waitFor(() =>
    expect(client.getQueryState(["quiz", "practice"])?.status).toBe("success"),
  );
}

test("starting saves a new quiz, records it once and opens it", async () => {
  const user = userEvent.setup();
  renderStart();

  await user.click(screen.getByRole("button", { name: "Start" }));

  expect(screen.getByText("At /quiz")).toBeInTheDocument();
  const saved = await readQuiz();
  expect(saved?.questions).toHaveLength(3);
  expect(screen.getByText(`Quiz ${saved?.id}`)).toBeInTheDocument();
  expect(recordAction).toHaveBeenCalledExactlyOnceWith(
    "quiz.start",
    expect.objectContaining({ "quiz.id": saved?.id, "bank.version": "a" }),
  );
});

test("an unfinished quiz is offered, and replacing it asks first", async () => {
  const user = userEvent.setup();
  const confirm = vi.fn(() => false);
  vi.stubGlobal("confirm", confirm);
  await writeQuiz(earlier);
  renderStart();

  await user.click(
    await screen.findByRole("link", { name: "Continue at question 2 of 3" }),
  );
  expect(screen.getByText("Quiz earlier")).toBeInTheDocument();
  cleanup();
  await renderStartAndRead();

  await user.click(screen.getByRole("button", { name: "Start" }));
  expect(confirm).toHaveBeenCalledExactlyOnceWith(
    "You have an unfinished quiz (question 2 of 3). Start a new one and lose those answers?",
  );
  expect(screen.getByText("At /")).toBeInTheDocument();
  expect((await readQuiz())?.id).toBe("earlier");
  expect(recordAction).not.toHaveBeenCalled();

  confirm.mockReturnValue(true);
  await user.click(screen.getByRole("button", { name: "Start" }));
  expect(screen.getByText("At /quiz")).toBeInTheDocument();
  expect((await readQuiz())?.id).not.toBe("earlier");
});

test("a quiz without answers, or a finished one, is replaced without asking", async () => {
  const user = userEvent.setup();
  const confirm = vi.fn(() => false);
  vi.stubGlobal("confirm", confirm);

  for (const quiz of [
    { ...earlier, answers: [] },
    { ...earlier, position: 3 },
  ]) {
    cleanup();
    await writeQuiz(quiz);
    await renderStartAndRead();
    await user.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByText("At /quiz")).toBeInTheDocument();
  }
  expect(confirm).not.toHaveBeenCalled();
});

test("a quiz started while the saved one is still being read isn't overwritten by it", async () => {
  await writeQuiz(startQuiz("earlier", request));
  const client = renderStart();

  // At once, before the database has answered.
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  await waitFor(() =>
    expect(client.getQueryState(["quiz", "practice"])?.fetchStatus).toBe(
      "idle",
    ),
  );

  const started = await readQuiz();
  expect(started?.id).not.toBe("earlier");
  expect(screen.getByText(`Quiz ${started?.id}`)).toBeInTheDocument();
});
