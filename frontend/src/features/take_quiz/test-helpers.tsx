// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, renderHook, screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { StrictMode, type ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, vi } from "vitest";
import {
  startQuiz,
  type Quiz,
  type QuizRequest,
} from "@/features/take_quiz/logic";
import { readQuiz, writeQuiz } from "@/features/take_quiz/store";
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

// A saved quiz of three questions on its page, for the tests of its parts.

/** Each test file calls this once, at its top. Every test then starts with an empty database and no API. */
export function startEachTestAfresh() {
  beforeEach(() => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    vi.stubGlobal("fetch", () => Promise.reject(Error("The API is down")));
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await readQuiz(null, "practice"); // Waits for the last write, so it can't land in the next test's database.
  });
}

/** When the test quizzes start. */
export const STARTED_AT = "2026-12-16T21:43:42.000Z";

export function question(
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

export const bank: QuestionBank = {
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
export function shown(question: BankQuestion, order: string[]): BankQuestion {
  const choice = (text: string) =>
    question.choices.find((other) => other.text === text)!;
  return { ...question, choices: order.map(choice) };
}

export const [sun, sky, even] = bank.questions;

/** As the setup screen would send it: sky, even numbers, sun, with the choices mixed. */
export const request: QuizRequest = {
  mode: "practice",
  bank,
  settings: DEFAULT_SETTINGS,
  questions: [
    shown(sky, ["Blue", "Green", "Pink", "Red"]),
    shown(even, ["Three", "Four", "Five", "Two"]),
    sun,
  ],
};

export const renderResults = (quiz: Quiz) => (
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
export function renderPage(alongside?: ReactNode, path = "/quiz") {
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
export async function renderQuiz(alongside?: ReactNode): Promise<Quiz> {
  const quiz = startQuiz("quiz-1", STARTED_AT, request);
  await writeQuiz(null, quiz);
  renderPage(alongside);
  await screen.findByRole("heading", { name: "Question 1 of 3" });
  return quiz;
}

/** Closes the page, then opens it again from the saved quiz. */
export async function refresh(question: string, path = "/quiz") {
  cleanup();
  renderPage(undefined, path);
  expect(screen.getByText("Loading your quiz…")).toBeInTheDocument();
  await screen.findByRole("heading", { name: question });
}

/**
 * What was recorded, as soon as the last step is saved: before that, the page doesn't know whether it counts.
 * For a test file that mocks `recordAction`.
 */
export async function recorded() {
  await readQuiz(null, "practice"); // Waits for the last write.
  return vi.mocked(recordAction).mock.calls.map(([name]) => name);
}

export const button = (name: string) => screen.getByRole("button", { name });
// In single choice and true/false questions, each choice is a button.
export const choice = (name: RegExp) => screen.getByRole("button", { name });
export const checkbox = (name: RegExp) =>
  screen.getByRole("checkbox", { name });
export const heading = (name: string) => screen.getByRole("heading", { name });
export const status = () => screen.getByRole("status");
/** Where the arrows at the bottom lead right now, from left to right. The others are disabled. */
export const arrows = () =>
  screen
    .queryAllByRole("button", { name: /^(Back|Forward)/ })
    .filter((arrow) => !arrow.matches(":disabled"))
    .map((arrow) => arrow.getAttribute("aria-label"));
export const feedbackLink = () =>
  screen.getByRole<HTMLAnchorElement>("link", {
    name: "Suggest a change to this question",
  });
/** The text of the explanation, or null if there is none on the page. */
export const explanation = () =>
  document.querySelector(".explanation .markdown")?.textContent ?? null;

export async function answerSky(user: UserEvent) {
  await user.click(choice(/Blue/));
  await user.click(button("Next question"));
}
