import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, test, vi } from "vitest";
import { routes } from "@/app/routes";
import { startQuiz, toAttempt, type Quiz } from "@/features/take_quiz/logic";
import { readQuiz, writeQuiz } from "@/features/take_quiz/store";
import { readAttempts, saveAttempt } from "@/shared/attempts/store";
import { BANK_FORMAT, type QuestionBank } from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS, type QuizMode } from "@/shared/quiz_settings";

const TIME = "2026-12-16T21:43:42.000Z";

const bank: QuestionBank = {
  format: BANK_FORMAT,
  version: "a",
  topics: [["Course"]],
  questions: ["one", "two"].map((id) => ({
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

/** A quiz whose first questions have a wrong answer. */
function quiz(mode: QuizMode, answered: number): Quiz {
  const { questions } = bank;
  const request = { mode, bank, settings: DEFAULT_SETTINGS, questions };
  return {
    ...startQuiz(mode, TIME, request),
    answers: Array<number[]>(answered).fill([1]),
    position: answered,
  };
}

test("clearing the history also deletes the last quiz of a mode, but not an unfinished one", async () => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // An empty database.
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(bank)),
  );
  const [finished, unfinished] = [quiz("practice", 2), quiz("exam", 1)];
  await writeQuiz(null, finished);
  await writeQuiz(null, unfinished);
  await saveAttempt(null, toAttempt(finished, TIME), finished.questions);
  const user = userEvent.setup();
  const router = createMemoryRouter(routes, { initialEntries: ["/quiz"] });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", { name: "Your results" });
  await act(() => router.navigate("/history/practice"));
  await screen.findByRole("link", { name: "Back to your history" });

  await act(() => router.navigate("/history"));
  await user.click(
    await screen.findByRole("button", { name: "Clear history" }),
  );
  await user.click(screen.getByRole("button", { name: "Yes, clear it" }));
  expect(await screen.findByText("Your history is empty.")).toBeVisible();
  expect(await readAttempts(null)).toEqual([]);

  // As with the browser's Back button: first the quiz in the history, which isn't there even for a moment.
  await act(() => router.navigate(-1));
  expect(router.state.location.pathname).toBe("/history/practice");
  expect(screen.queryByText("Your results")).not.toBeInTheDocument();
  expect(
    await screen.findByText("This quiz isn't in your history."),
  ).toBeVisible();

  // Then the page of the quiz itself. Without it, that leads to the start.
  await act(() => router.navigate(-1));
  expect(
    await screen.findByRole("link", { name: /^Continue/ }),
  ).toHaveAttribute("href", "/exam");
  await screen.findByRole("group", { name: "Mode" });
  expect(router.state.location.pathname).toBe("/");
  expect(screen.queryByRole("link", { name: "Your history" })).toBeNull();
  expect(await readQuiz(null, "practice")).toBeNull();
  expect(await readQuiz(null, "exam")).toEqual(unfinished);
});
