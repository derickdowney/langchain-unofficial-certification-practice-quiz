import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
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
import { useSavedQuiz } from "@/features/take_quiz/useSavedQuiz";

startEachTestAfresh();

const quiz = startQuiz("quiz-1", STARTED_AT, request);
const pickBlue = (current: Quiz) => answerQuestion(current, [1]);

/** The hook, once it has read the quiz. */
async function renderSavedQuiz() {
  const client = new QueryClient();
  await writeQuiz(quiz);
  const { result } = renderHook(() => useSavedQuiz("practice"), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  await waitFor(() => expect(result.current.quiz).toEqual(quiz));
  return result;
}

// In both tests, the visitor is faster than the browser's database.

test("a step that another tab has already taken doesn't undo the next one here", async () => {
  const result = await renderSavedQuiz();
  const answered = pickBlue(quiz);
  await writeQuiz(answered); // The same answer, in the other tab.

  await act(() =>
    Promise.all([
      result.current.take(pickBlue),
      result.current.take(nextQuestion),
    ]),
  );

  expect(result.current.quiz).toEqual(nextQuestion(answered));
  expect(await readQuiz("practice")).toEqual(nextQuestion(answered));
});

test("a quiz that is deleted while its last answer is still being saved stays deleted", async () => {
  const result = await renderSavedQuiz();

  await act(async () => {
    const step = result.current.take(pickBlue);
    result.current.remove();
    await step;
    expect(await readQuiz("practice")).toBeNull();
  });

  expect(result.current.quiz).toBeNull();
});
