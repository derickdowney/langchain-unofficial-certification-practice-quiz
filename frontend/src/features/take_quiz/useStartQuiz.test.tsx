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
import {
  useSavedQuiz,
  useUnfinishedQuizzes,
} from "@/features/take_quiz/useSavedQuiz";
import { useStartQuiz } from "@/features/take_quiz/useStartQuiz";
import { BANK_FORMAT, type QuestionBank } from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS, type QuizMode } from "@/shared/quiz_settings";
import { recordAction } from "@/shared/telemetry";

/** When the test quizzes start. */
const STARTED_AT = "2026-12-16T21:43:42.000Z";

vi.mock("@/shared/telemetry");

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // An empty database for each test.
  vi.mocked(recordAction).mockClear();
});

afterEach(async () => {
  await readQuiz(null, "practice"); // Waits for the last write, so it can't land in the next test's database.
});

const bank: QuestionBank = {
  format: BANK_FORMAT,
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
  mode: "practice" as const,
  bank,
  settings: DEFAULT_SETTINGS,
  questions: bank.questions,
};

/** An earlier quiz, at question 2 of 3, with one answer. */
const earlier: Quiz = {
  ...startQuiz("earlier", STARTED_AT, request),
  answers: [[0]],
  position: 1,
};

const examRequest = {
  ...request,
  mode: "exam" as const,
  settings: { ...DEFAULT_SETTINGS, topics: [["Course"]] },
};

/** An exam at question 3 of 3. */
const exam: Quiz = {
  ...startQuiz("the-exam", STARTED_AT, examRequest),
  answers: [[0], [0]],
  position: 2,
};

function StartPage() {
  const start = useStartQuiz();
  return (
    <main>
      {useUnfinishedQuizzes()?.map((quiz) => (
        <ContinueQuiz key={quiz.mode} quiz={quiz} />
      ))}
      <button type="button" onClick={() => start(request)}>
        Start
      </button>
      <button type="button" onClick={() => start(examRequest)}>
        Start exam
      </button>
    </main>
  );
}

function QuizPage({ mode }: { mode: QuizMode }) {
  const { quiz } = useSavedQuiz(mode);
  return (
    <p>
      {mode} {quiz?.id}
    </p>
  );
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
            <Route path="/quiz" element={<QuizPage mode="practice" />} />
            <Route path="/exam" element={<QuizPage mode="exam" />} />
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
  for (const mode of ["practice", "exam"]) {
    await waitFor(() =>
      expect(client.getQueryState(["quiz", null, mode])?.status).toBe(
        "success",
      ),
    );
  }
}

test("starting saves a new quiz, records it once and opens it", async () => {
  const user = userEvent.setup();
  renderStart();

  await user.click(screen.getByRole("button", { name: "Start" }));

  expect(await screen.findByText("At /quiz")).toBeInTheDocument();
  const saved = await readQuiz(null, "practice");
  expect(saved?.questions).toHaveLength(3);
  expect(screen.getByText(`practice ${saved?.id}`)).toBeInTheDocument();
  expect(recordAction).toHaveBeenCalledExactlyOnceWith(
    "quiz.start",
    expect.objectContaining({ "quiz.id": saved?.id, "bank.version": "a" }),
  );
});

test("an unfinished quiz is offered, and replacing it asks first", async () => {
  const user = userEvent.setup();
  const confirm = vi.fn(() => false);
  vi.stubGlobal("confirm", confirm);
  await writeQuiz(null, earlier);
  renderStart();

  await user.click(
    await screen.findByRole("link", {
      name: "Continue practice quiz (2 of 3)",
    }),
  );
  expect(screen.getByText("practice earlier")).toBeInTheDocument();
  cleanup();
  await renderStartAndRead();

  await user.click(screen.getByRole("button", { name: "Start" }));
  await waitFor(() =>
    expect(confirm).toHaveBeenCalledExactlyOnceWith(
      "You have an unfinished practice quiz (question 2 of 3). Start a new one and lose those answers?",
    ),
  );
  expect(screen.getByText("At /")).toBeInTheDocument();
  expect((await readQuiz(null, "practice"))?.id).toBe("earlier");
  expect(recordAction).not.toHaveBeenCalled();

  confirm.mockReturnValue(true);
  await user.click(screen.getByRole("button", { name: "Start" }));
  expect(await screen.findByText("At /quiz")).toBeInTheDocument();
  expect((await readQuiz(null, "practice"))?.id).not.toBe("earlier");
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
    await writeQuiz(null, quiz);
    await renderStartAndRead();
    await user.click(screen.getByRole("button", { name: "Start" }));
    expect(await screen.findByText("At /quiz")).toBeInTheDocument();
  }
  expect(confirm).not.toHaveBeenCalled();
});

test("a quiz started while the saved one is still being read isn't overwritten by it", async () => {
  await writeQuiz(null, startQuiz("earlier", STARTED_AT, request));
  const client = renderStart();

  // At once, before the database has answered.
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  await screen.findByText("At /quiz");
  await waitFor(() =>
    expect(client.getQueryState(["quiz", null, "practice"])?.fetchStatus).toBe(
      "idle",
    ),
  );

  const started = await readQuiz(null, "practice");
  expect(started?.id).not.toBe("earlier");
  expect(screen.getByText(`practice ${started?.id}`)).toBeInTheDocument();
});

test("each mode has its own unfinished quiz, and the start page offers both", async () => {
  const user = userEvent.setup();
  const confirm = vi.fn(() => false);
  vi.stubGlobal("confirm", confirm);
  await writeQuiz(null, exam);
  await writeQuiz(null, { ...earlier, answers: [], position: 0 });
  await renderStartAndRead();
  await screen.findByRole("link", {
    name: "Continue exam (3 of 3)",
  });

  expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
    "Continue exam (3 of 3)",
    "Continue practice quiz (1 of 3)",
  ]);

  // A new practice quiz leaves the exam alone, without asking.
  await user.click(screen.getByRole("button", { name: "Start" }));
  expect(await screen.findByText("At /quiz")).toBeInTheDocument();
  expect(confirm).not.toHaveBeenCalled();
  expect((await readQuiz(null, "exam"))?.id).toBe("the-exam");

  // A new exam asks about the exam.
  cleanup();
  await renderStartAndRead();
  await user.click(screen.getByRole("button", { name: "Start exam" }));
  await waitFor(() =>
    expect(confirm).toHaveBeenCalledExactlyOnceWith(
      "You have an unfinished exam (question 3 of 3). Start a new one and lose those answers?",
    ),
  );
  confirm.mockReturnValue(true);
  await user.click(screen.getByRole("button", { name: "Start exam" }));
  expect(await screen.findByText("At /exam")).toBeInTheDocument();
  const started = await readQuiz(null, "exam");
  expect(started?.id).not.toBe("the-exam");
  expect(started?.mode).toBe("exam");
  expect(screen.getByText(`exam ${started?.id}`)).toBeInTheDocument();
  expect(recordAction).toHaveBeenLastCalledWith(
    "quiz.start",
    expect.objectContaining({
      "quiz.mode": "exam",
      "quiz.order": "shuffled",
      "quiz.topics": "Course",
    }),
  );
});

const links = () =>
  screen.queryAllByRole("link").map((link) => link.textContent);

test("an unfinished quiz can be deleted, but only after a question", async () => {
  const user = userEvent.setup();
  await writeQuiz(null, exam);
  await writeQuiz(null, earlier);
  await renderStartAndRead();
  const both = ["Continue exam (3 of 3)", "Continue practice quiz (2 of 3)"];
  expect(links()).toEqual(both);

  await user.click(
    screen.getByRole("button", { name: "Delete the practice quiz" }),
  );
  const dialog = screen.getByRole("dialog", {
    name: "Are you sure you want to delete this quiz?",
  });
  expect(dialog).toHaveAccessibleDescription(
    "The practice quiz is at question 2 of 3.",
  );
  await user.click(screen.getByRole("button", { name: "No, keep it" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(links()).toEqual(both);
  expect(await readQuiz(null, "practice")).toEqual(earlier);

  await user.click(
    screen.getByRole("button", { name: "Delete the practice quiz" }),
  );
  await user.click(screen.getByRole("button", { name: "Yes, delete it" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(links()).toEqual(both.slice(0, 1));
  expect(await readQuiz(null, "practice")).toBeNull();
  expect(await readQuiz(null, "exam")).toEqual(exam);
});

test("after a deletion, a new quiz starts without a question", async () => {
  const user = userEvent.setup();
  const confirm = vi.fn(() => false);
  vi.stubGlobal("confirm", confirm);
  await writeQuiz(null, earlier);
  await renderStartAndRead();

  await user.click(
    screen.getByRole("button", { name: "Delete the practice quiz" }),
  );
  await user.click(screen.getByRole("button", { name: "Yes, delete it" }));
  await user.click(screen.getByRole("button", { name: "Start" }));

  expect(await screen.findByText("At /quiz")).toBeInTheDocument();
  expect(confirm).not.toHaveBeenCalled();
});

test("the link keeps up with another tab, as soon as the visitor comes back", async () => {
  await writeQuiz(null, startQuiz("earlier", STARTED_AT, request));
  await renderStartAndRead();
  expect(links()).toEqual(["Continue practice quiz (1 of 3)"]);
  await writeQuiz(null, earlier);

  window.dispatchEvent(new Event("visibilitychange"));

  await screen.findByRole("link", { name: "Continue practice quiz (2 of 3)" });
});

test("another tab's answers aren't lost without a question, even if this tab hasn't seen them", async () => {
  const user = userEvent.setup();
  const confirm = vi.fn(() => false);
  vi.stubGlobal("confirm", confirm);
  await writeQuiz(null, startQuiz("earlier", STARTED_AT, request));
  await renderStartAndRead();
  await writeQuiz(null, earlier); // Its first answer, from the other tab.
  expect(links()).toEqual(["Continue practice quiz (1 of 3)"]);

  await user.click(screen.getByRole("button", { name: "Start" }));

  await waitFor(() =>
    expect(confirm).toHaveBeenCalledExactlyOnceWith(
      "You have an unfinished practice quiz (question 2 of 3). Start a new one and lose those answers?",
    ),
  );
  expect(links()).toEqual(["Continue practice quiz (2 of 3)"]);
  expect(await readQuiz(null, "practice")).toEqual(earlier);
});
