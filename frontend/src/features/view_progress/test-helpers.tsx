import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import { ProgressPage } from "@/features/view_progress/ProgressPage";
import type { Attempt } from "@/shared/attempts/attempt";
import { readAttempts } from "@/shared/attempts/store";
import {
  BANK_FORMAT,
  type BankQuestion,
  type QuestionBank,
} from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";

/** Each question's ID is its text, and `questions` says which topic it's in, e.g. "Course > MCP". */
export function bankWith(
  topics: readonly string[],
  questions: Record<string, string>,
): QuestionBank {
  const path = (topic: string) => topic.split(" > ");
  return {
    format: BANK_FORMAT,
    version: "a",
    topics: topics.map(path),
    questions: Object.entries(questions).map(
      ([id, topic]) => ({ id, prompt: id, topic: path(topic) }) as BankQuestion,
    ),
  };
}

/** A quiz that asked these questions, and whether each answer was right. */
export function quiz(
  id: string,
  day: number,
  answers: Record<string, boolean>,
  topic?: string,
): Attempt {
  return {
    id,
    mode: topic ? "practice" : "exam",
    settings: topic
      ? { ...DEFAULT_SETTINGS, topics: [["Course", topic]] }
      : null,
    bank_version: "a",
    started_at: `2026-12-${day}T12:00:00.000Z`,
    finished_at: `2026-12-${day}T12:30:00.000Z`,
    answers: Object.entries(answers).map(([question_id, correct]) => ({
      question_id,
      revision_id: 1,
      selected: [0],
      correct,
    })),
  };
}

/** A day of December 2026, as the page shows it. */
export const day = (number: number) =>
  new Date(2026, 11, number).toLocaleDateString(undefined, {
    dateStyle: "medium",
  });

/** The page with these quizzes, the newest first. Its test file has to mock `readAttempts`. */
export function renderPage(
  quizzes: readonly Attempt[],
  bank: QuestionBank,
  respond: () => Promise<Response> = async () => Response.json(bank),
) {
  vi.mocked(readAttempts).mockResolvedValue([...quizzes]);
  vi.stubGlobal("fetch", vi.fn(respond));
  // retry: false, because the default retries would outlast the test's timeout.
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ProgressPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** How many questions the visitor knows. */
export const known = () =>
  screen.getByRole("heading", { name: /^You kn[eo]w/ }).textContent;

export const numbers = () =>
  [...document.querySelectorAll(".progress-numbers > li")].map(
    (item) => item.textContent,
  );

export const slider = () => screen.getByRole<HTMLInputElement>("slider");

export const slideTo = (step: number) =>
  fireEvent.change(slider(), { target: { value: step } });

export const quizLine = () => document.querySelector(".progress-quiz")!;
