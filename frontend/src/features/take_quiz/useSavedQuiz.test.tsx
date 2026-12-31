import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import {
  answerQuestion,
  nextQuestion,
  startQuiz,
  type Quiz,
} from "@/features/take_quiz/logic";
import { readQuiz, writeQuiz } from "@/features/take_quiz/store";
import {
  STARTED_AT,
  request,
  startEachTestAfresh,
} from "@/features/take_quiz/test-helpers";
import {
  pageOf,
  useQuizPage,
  useSavedQuiz,
} from "@/features/take_quiz/useSavedQuiz";
import type { QuizMode } from "@/shared/quiz_settings";

startEachTestAfresh();

const quiz = startQuiz("quiz-1", STARTED_AT, request);
const pickBlue = (current: Quiz) => answerQuestion(current, [1], STARTED_AT);

/** The hook, once it has read the practice quiz. */
async function renderSavedQuiz() {
  const client = new QueryClient();
  await writeQuiz(null, quiz);
  const { result, rerender } = renderHook(useSavedQuiz, {
    initialProps: "practice" as QuizMode,
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  await waitFor(() => expect(result.current.quiz).toEqual(quiz));
  return { result, rerender };
}

/** TanStack Query tells React only after this what has changed. */
const moment = () => act(() => new Promise((resolve) => setTimeout(resolve)));

// In the first two tests, the visitor is faster than the browser's database.

test("a step that another tab has already taken doesn't undo the next one here", async () => {
  const { result } = await renderSavedQuiz();
  const answered = pickBlue(quiz);
  await writeQuiz(null, answered); // The same answer, in the other tab.

  await act(() =>
    Promise.all([
      result.current.take(pickBlue),
      result.current.take(nextQuestion),
    ]),
  );
  await moment();

  expect(result.current.quiz).toEqual(nextQuestion(answered));
  expect(await readQuiz(null, "practice")).toEqual(nextQuestion(answered));
});

test("a quiz that is deleted while its last answer is still being saved stays deleted", async () => {
  const { result } = await renderSavedQuiz();

  await act(async () => {
    const step = result.current.take(pickBlue);
    result.current.remove();
    await step;
    expect(await readQuiz(null, "practice")).toBeNull();
  });
  await moment();

  expect(result.current.quiz).toBeNull();
});

test("one mode never shows the quiz of the other, not even while its own is read", async () => {
  const { result, rerender } = await renderSavedQuiz();

  rerender("exam"); // As when the browser goes back from one quiz straight to the other.

  expect(result.current.quiz).toBeUndefined();
  await waitFor(() => expect(result.current.quiz).toBeNull());
});

test("what another device has changed is told only on the page of that quiz, as long as it's open", () => {
  const tell = vi.fn();
  const { unmount } = renderHook(() => useQuizPage("practice", tell));

  expect(pageOf(null, "practice")?.tell).toBe(tell);
  expect(pageOf(null, "exam")).toBeNull();
  expect(pageOf("user_ada", "practice")).toBeNull();

  unmount();
  expect(pageOf(null, "practice")).toBeNull();
});
