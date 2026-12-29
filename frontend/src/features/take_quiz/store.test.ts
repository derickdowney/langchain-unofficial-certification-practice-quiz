// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test, vi } from "vitest";
import {
  answerQuestion,
  nextQuestion,
  startQuiz,
  type Quiz,
} from "@/features/take_quiz/logic";
import {
  changeQuiz,
  QUIZ_FORMAT,
  readQuiz,
  writeQuiz,
} from "@/features/take_quiz/store";
import { withDatabase } from "@/shared/database";
import { BANK_FORMAT } from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";

const questions = ["one", "two"].map((id) => ({
  id,
  revision_id: 1,
  type: "true_false" as const,
  section: "build" as const,
  topic: ["Course"],
  prompt: id,
  choices: [
    { id: 0, text: "True", correct: true },
    { id: 1, text: "False", correct: false },
  ],
  tags: [],
}));

const start = (
  id: string,
  startedAt: string,
  mode: Quiz["mode"] = "practice",
) =>
  startQuiz(id, startedAt, {
    mode,
    settings: DEFAULT_SETTINGS,
    bank: {
      format: BANK_FORMAT,
      version: "a",
      topics: [["Course"]],
      questions,
    },
    questions,
  });

const quiz = start("quiz-1", "2026-12-16T21:43:42.000Z");
const [yes, no] = [answerQuestion(quiz, [0]), answerQuestion(quiz, [1])];
const newer = start("quiz-2", "2026-12-16T21:50:00.000Z");

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // An empty database for each test.
});

test("each step is saved, and so is a deletion, for one mode at a time", async () => {
  const exam = start("exam-1", quiz.startedAt, "exam");
  await writeQuiz(quiz);
  await writeQuiz(exam);

  expect(await changeQuiz(quiz, yes)).toBe(yes);
  expect(await readQuiz("practice")).toEqual(yes);
  expect(await changeQuiz(yes, nextQuestion(yes))).toEqual(nextQuestion(yes));
  expect(await readQuiz("practice")).toEqual(nextQuestion(yes));
  expect(await changeQuiz(nextQuestion(yes), null)).toBeNull();
  expect(await readQuiz("practice")).toBeNull();
  expect(await readQuiz("exam")).toEqual(exam);
});

test.each([
  { name: "a quiz with another answer", saved: no },
  { name: "a quiz with the same answer", saved: yes },
  { name: "a new quiz", saved: newer },
])("neither a step nor a deletion replaces $name", async ({ saved }) => {
  await writeQuiz(saved);

  expect(await changeQuiz(quiz, yes)).toEqual(saved);
  expect(await changeQuiz(quiz, null)).toEqual(saved);
  expect(await readQuiz("practice")).toEqual(saved);
});

test("of two tabs that answer at the same time, one counts, and both know which", async () => {
  await writeQuiz(quiz);
  // Another copy of the module, as in another tab. In one tab, each write waits for the one before.
  vi.resetModules();
  const other = await import("@/features/take_quiz/store");
  expect(other.changeQuiz).not.toBe(changeQuiz);

  const [here, there] = await Promise.all([
    changeQuiz(quiz, yes),
    other.changeQuiz(quiz, no),
  ]);

  expect(here).toEqual(there);
  expect(await readQuiz("practice")).toEqual(here);
});

test("a quiz that is still open is saved again after it was deleted in another tab", async () => {
  expect(await readQuiz("practice")).toBeNull();
  expect(await changeQuiz(quiz, yes)).toBe(yes);
  expect(await readQuiz("practice")).toEqual(yes);
});

test("a saved quiz in an unknown format is replaced", async () => {
  await withDatabase((db) =>
    db.put("quizzes", { format: QUIZ_FORMAT + 1, quiz: no }, "practice"),
  );
  expect(await changeQuiz(quiz, yes)).toBe(yes);
  expect(await readQuiz("practice")).toEqual(yes);
});

test("without IndexedDB, every step counts", async () => {
  vi.stubGlobal("indexedDB", undefined);
  expect(await changeQuiz(quiz, yes)).toBe(yes);
  expect(await changeQuiz(yes, null)).toBeNull();
});
