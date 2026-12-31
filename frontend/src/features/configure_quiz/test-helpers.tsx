import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, renderHook, screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import { vi } from "vitest";
import { ConfigureQuizPage } from "@/features/configure_quiz/ConfigureQuizPage";
import type { QuizRequest } from "@/features/configure_quiz/logic";
import type { Attempt } from "@/shared/attempts/attempt";
import {
  BANK_FORMAT,
  type BankQuestion,
  type QuestionBank,
} from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";
import { useShortcuts } from "@/shared/ui/useShortcuts";

// The start page with a small bank, for the tests of its parts.

export const ONE = ["Course A", "Module 1", "Topic One"];
export const TWO = ["Course A", "Module 1", "Topic Two"];
export const FOUR = ["Course B", "Module 1", "Topic Four"];

export function question(id: string, topic: string[]): BankQuestion {
  return {
    id,
    revision_id: 1,
    type: "true_false",
    section: "build",
    topic,
    prompt: id,
    choices: [
      { id: 0, text: "True", correct: true },
      { id: 1, text: "False", correct: false },
    ],
    tags: [],
  };
}

export const bank: QuestionBank = {
  format: BANK_FORMAT,
  version: "a",
  topics: [
    ["Course A"],
    ["Course A", "Module 1"],
    ONE,
    TWO,
    ["Course B"],
    ["Course B", "Module 1"],
    FOUR,
  ],
  questions: [
    question("q1", ONE),
    question("q2", ONE),
    question("q3", TWO),
    question("q4", FOUR),
  ],
};

/** The bank with tags on the first three questions. */
export const taggedBank: QuestionBank = {
  ...bank,
  questions: bank.questions.map((question, i) => ({
    ...question,
    tags: [["mcp"], ["cli", "mcp"], ["skills"], []][i],
  })),
};

// jsdom has no IndexedDB, so these tests always download the bank.
export const bankResponse = (body: QuestionBank = bank) => Response.json(body);

export const minigame = {
  bestScore: 14 as number | null,
  onStart: vi.fn<() => void>(),
};

/** `alongside` is shown next to the page. Gives the `onStart` it was given. */
export function renderPage(
  alongside?: ReactNode,
  game = minigame,
  accountControl?: ReactNode,
) {
  // retry: false, because the default retries would outlast the test's timeout.
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const onStart = vi.fn<(request: QuizRequest) => void>();
  renderHook(useShortcuts); // As App does.
  const page = (
    <ConfigureQuizPage
      onStart={onStart}
      minigame={game}
      accountControl={accountControl}
      continueQuiz={<p>Continue the quiz</p>}
    />
  );
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Routes>
          <Route path="/" element={page} />
          <Route path="/history" element={<main>The history</main>} />
          <Route path="/progress" element={<main>The progress</main>} />
        </Routes>
      </MemoryRouter>
      {alongside}
    </QueryClientProvider>,
  );
  return onStart;
}

export function stubBank(body: QuestionBank = bank) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => bankResponse(body)),
  );
}

/** A finished quiz of the whole bank, in which these questions were wrong. */
export const attemptMissing = (...missed: string[]) =>
  ({
    answers: bank.questions.map(({ id }) => ({
      question_id: id,
      correct: !missed.includes(id),
    })),
  }) as Attempt;

/** A finished exam of every topic, in which these questions were wrong. */
export const examMissing = (...missed: string[]): Attempt => ({
  ...attemptMissing(...missed),
  mode: "exam",
  settings: DEFAULT_SETTINGS,
});

/** Waits until the questions are loaded. */
export const settings = () => screen.findByRole("group", { name: "Mode" });
export const status = () => screen.getByRole("status");
export const topic = (name: RegExp) => screen.getByRole("checkbox", { name });
export const tag = topic; // Both are checkboxes.
export const start = () => screen.getByRole("button", { name: "Start quiz" });
export const most = () =>
  screen.getByRole("spinbutton", { name: "How many questions at most?" });
export const mode = (name: "Exam Mode" | "Practice Mode") =>
  screen.getByRole("radio", { name: new RegExp(`^${name}:`) });
export const ticked = () =>
  screen.queryAllByRole("checkbox", { checked: true });
/** The line that opens and closes the exam topics. It can go on after its name. */
export const examLine = () => screen.getByText(/^Exam topics/);
/** The same for the practice options. */
export const OPTIONS_LINE = /^Practice options/;
export const optionsLine = () => screen.getByText(OPTIONS_LINE);
/** The line of a section in there, such as "Tags". */
export const sectionLine = (name: string) =>
  screen.getByText(new RegExp(`^${name}(:|$)`), { selector: "summary" });
export const group = (name: string) => screen.getByRole("group", { name });
export const button = (name: string) => screen.getByRole("button", { name });
/** Chooses Exam Mode and opens its topics, which are closed at first. */
export async function openExamTopics(user: UserEvent) {
  await user.click(mode("Exam Mode"));
  await user.click(examLine());
}
/** Opens the practice options and everything in them: at first, their sections are closed. */
export async function openEverything(user: UserEvent) {
  await user.click(optionsLine());
  await user.click(button("Expand all"));
}
export const ids = (request: QuizRequest | undefined) =>
  request?.questions.map(({ id }) => id).toSorted();
