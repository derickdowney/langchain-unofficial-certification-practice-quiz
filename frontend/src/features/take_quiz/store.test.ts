// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test, vi } from "vitest";
import {
  answerQuestion,
  nextQuestion,
  startQuiz,
  toAccountQuiz,
  type Quiz,
} from "@/features/take_quiz/logic";
import {
  changeQuiz,
  localQuizzes,
  QUIZ_FORMAT,
  readBeforeLoad,
  readQuiz,
  takeFromAccount,
  writeQuiz,
} from "@/features/take_quiz/store";
import type { Note } from "@/shared/account/send";
import { withDatabase, type Owner } from "@/shared/database";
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

const NOW = "2026-12-16T21:44:00.000Z";
const quiz = start("quiz-1", "2026-12-16T21:43:42.000Z");
const yes = answerQuestion(quiz, [0], NOW);
const no = answerQuestion(quiz, [1], NOW);
const newer = start("quiz-2", "2026-12-16T21:50:00.000Z");

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // An empty database for each test.
});

test("each step is saved, and so is a deletion, for one mode at a time", async () => {
  const exam = start("exam-1", quiz.startedAt, "exam");
  await writeQuiz(null, quiz);
  await writeQuiz(null, exam);

  expect(await changeQuiz(null, quiz, yes)).toBe(yes);
  expect(await readQuiz(null, "practice")).toEqual(yes);
  expect(await changeQuiz(null, yes, nextQuestion(yes))).toEqual(
    nextQuestion(yes),
  );
  expect(await readQuiz(null, "practice")).toEqual(nextQuestion(yes));
  expect(await changeQuiz(null, nextQuestion(yes), null)).toBeNull();
  expect(await readQuiz(null, "practice")).toBeNull();
  expect(await readQuiz(null, "exam")).toEqual(exam);
});

test.each([
  { name: "a quiz with another answer", saved: no },
  { name: "a quiz with the same answer", saved: yes },
  { name: "a new quiz", saved: newer },
])("neither a step nor a deletion replaces $name", async ({ saved }) => {
  await writeQuiz(null, saved);

  expect(await changeQuiz(null, quiz, yes)).toEqual(saved);
  expect(await changeQuiz(null, quiz, null)).toEqual(saved);
  expect(await readQuiz(null, "practice")).toEqual(saved);
});

test("of two tabs that answer at the same time, one counts, and both know which", async () => {
  await writeQuiz(null, quiz);
  // Another copy of the module, as in another tab. In one tab, each write waits for the one before.
  vi.resetModules();
  const other = await import("@/features/take_quiz/store");
  expect(other.changeQuiz).not.toBe(changeQuiz);

  const [here, there] = await Promise.all([
    changeQuiz(null, quiz, yes),
    other.changeQuiz(null, quiz, no),
  ]);

  expect(here).toEqual(there);
  expect(await readQuiz(null, "practice")).toEqual(here);
});

test("a quiz that is still open is saved again after it was deleted in another tab", async () => {
  expect(await readQuiz(null, "practice")).toBeNull();
  expect(await changeQuiz(null, quiz, yes)).toBe(yes);
  expect(await readQuiz(null, "practice")).toEqual(yes);
});

test("a saved quiz in an unknown format is replaced", async () => {
  await withDatabase(null, (db) =>
    db.put("quizzes", { format: QUIZ_FORMAT + 1, quiz: no }, "practice"),
  );
  expect(await changeQuiz(null, quiz, yes)).toBe(yes);
  expect(await readQuiz(null, "practice")).toEqual(yes);
});

test("each account has quizzes of its own, and so does the browser", async () => {
  await writeQuiz(null, quiz);
  await writeQuiz("user_ada", newer);
  expect(await readQuiz(null, "practice")).toEqual(quiz);
  expect(await readQuiz("user_ada", "practice")).toEqual(newer);
  expect(await readQuiz("user_bob", "practice")).toBeNull();

  // Of two quizzes in one place, the newer one would win.
  expect(await changeQuiz(null, quiz, yes)).toBe(yes);
  expect(await changeQuiz("user_ada", newer, null)).toBeNull();
  expect(await readQuiz(null, "practice")).toEqual(yes);
  expect(await readQuiz("user_ada", "practice")).toBeNull();
});

/** What is still to be sent, by quiz ID. */
const unsent = (owner: Owner) =>
  withDatabase(owner, async (db) => {
    const notes = await db.getAll("unsent");
    const ids = await db.getAllKeys("unsent");
    return Object.fromEntries(ids.map((id, i) => [id, notes[i]]));
  });
/** As soon as the account has everything. */
const forgetNotes = () => withDatabase("user_ada", (db) => db.clear("unsent"));
const note = (current: Quiz, isNew: boolean): Note => ({
  attempt: toAccountQuiz(current),
  isNew,
});

test("in an account, each step leaves a note of what is new, until it's sent", async () => {
  await writeQuiz("user_ada", quiz);
  expect(await unsent("user_ada")).toEqual({ "quiz-1": note(quiz, true) });
  await changeQuiz("user_ada", quiz, yes);
  expect(await unsent("user_ada")).toEqual({ "quiz-1": note(yes, true) });

  await forgetNotes();
  const second = nextQuestion(yes);
  await changeQuiz("user_ada", yes, second);
  expect(await unsent("user_ada")).toEqual({}); // There is no new answer.
  const answered = answerQuestion(second, [1], NOW);
  await changeQuiz("user_ada", second, answered);
  expect(await unsent("user_ada")).toEqual({ "quiz-1": note(answered, false) });
  expect(note(answered, false)).toMatchObject({
    attempt: { finished_at: NOW }, // Although the visitor hasn't seen the results.
  });

  await forgetNotes();
  await changeQuiz("user_ada", answered, nextQuestion(answered));
  expect(await unsent("user_ada")).toEqual({});
});

test("once the account knows a quiz, it needs only the answers, however many are still to be sent", async () => {
  await writeQuiz("user_ada", quiz);
  await forgetNotes();
  await changeQuiz("user_ada", quiz, yes);
  await changeQuiz("user_ada", yes, nextQuestion(yes));
  const answered = answerQuestion(nextQuestion(yes), [1], NOW);
  await changeQuiz("user_ada", nextQuestion(yes), answered);

  expect(await unsent("user_ada")).toEqual({ "quiz-1": note(answered, false) });
});

test("an unfinished quiz that the visitor gives up goes from the account too, even if it may not have got there yet", async () => {
  await writeQuiz("user_ada", yes);
  await writeQuiz("user_ada", newer, yes);
  expect(await unsent("user_ada")).toEqual({
    "quiz-1": { deleted: true, ifUnanswered: false },
    "quiz-2": note(newer, true),
  });

  // This browser knows of no answer to this one, so nobody has said that there are some to lose.
  await changeQuiz("user_ada", newer, null);
  expect(await unsent("user_ada")).toEqual({
    "quiz-1": { deleted: true, ifUnanswered: false },
    "quiz-2": { deleted: true, ifUnanswered: true },
  });
});

test("a quiz that nobody has asked about stays in the account", async () => {
  // In the meantime, another tab has loaded the account, and its older quiz is here now.
  const older = start("quiz-0", "2026-12-16T21:00:00.000Z");
  const load = () => takeFromAccount("user_ada", "practice", () => older);

  await load();
  expect(await changeQuiz("user_ada", quiz, null)).toEqual(older);
  expect(await readQuiz("user_ada", "practice")).toEqual(older);
  expect(await unsent("user_ada")).toEqual({});

  expect(await changeQuiz("user_ada", quiz, yes)).toEqual(yes);
  expect(await unsent("user_ada")).toEqual({ "quiz-1": note(yes, true) });

  await forgetNotes();
  await load();
  await writeQuiz("user_ada", newer, yes);
  expect(await unsent("user_ada")).toEqual({
    "quiz-1": { deleted: true, ifUnanswered: false },
    "quiz-2": note(newer, true),
  });
});

test("a finished quiz stays in the account, because it's in the history", async () => {
  const last = answerQuestion(nextQuestion(yes), [1], NOW);
  const finished = nextQuestion(last);
  await writeQuiz("user_ada", finished);
  await forgetNotes();
  await changeQuiz("user_ada", finished, null);
  expect(await unsent("user_ada")).toEqual({});

  await writeQuiz("user_ada", finished);
  await forgetNotes();
  await writeQuiz("user_ada", newer, finished);
  expect(await unsent("user_ada")).toEqual({ "quiz-2": note(newer, true) });
});

test("a step that another tab was faster with leaves the other tab's note", async () => {
  await writeQuiz("user_ada", quiz);
  await changeQuiz("user_ada", quiz, yes);

  await changeQuiz("user_ada", quiz, no);
  await changeQuiz("user_ada", quiz, null);

  expect(await unsent("user_ada")).toEqual({ "quiz-1": note(yes, true) });
});

test("a quiz that goes on here after another tab has deleted it goes to the account again, as a whole", async () => {
  await writeQuiz("user_ada", yes);
  await changeQuiz("user_ada", yes, null);

  await changeQuiz("user_ada", yes, nextQuestion(yes));

  expect(await unsent("user_ada")).toEqual({
    "quiz-1": note(nextQuestion(yes), true),
  });
});

test("what comes from the account leaves no note, and only the next answer goes back there", async () => {
  const exam = start("exam-1", quiz.startedAt, "exam");
  await writeQuiz("user_ada", exam);
  await forgetNotes();

  await takeFromAccount("user_ada", "practice", (saved) => {
    expect(saved).toBeNull();
    return yes;
  });
  await takeFromAccount("user_ada", "exam", (saved) => {
    expect(saved).toEqual(exam);
    return null;
  });
  expect(await readQuiz("user_ada", "practice")).toEqual(yes);
  expect(await readQuiz("user_ada", "exam")).toBeNull();
  expect(await unsent("user_ada")).toEqual({});

  const second = nextQuestion(yes);
  await changeQuiz("user_ada", yes, second);
  const answered = answerQuestion(second, [1], NOW);
  await changeQuiz("user_ada", second, answered);
  expect(await unsent("user_ada")).toEqual({ "quiz-1": note(answered, false) });
});

test("before a load, it's known what is here, and what the account doesn't have yet", async () => {
  const exam = start("exam-1", quiz.startedAt, "exam");
  await writeQuiz("user_ada", quiz);
  await writeQuiz("user_ada", exam);
  await forgetNotes();
  expect(await readBeforeLoad("user_ada")).toEqual({
    settled: [exam, quiz],
    known: ["exam-1", "quiz-1"],
  });

  void changeQuiz("user_ada", exam, null);
  void changeQuiz("user_ada", quiz, yes); // It waits for both.
  expect(await readBeforeLoad("user_ada")).toEqual({
    settled: [],
    known: ["quiz-1", "exam-1", "quiz-1"],
  });
});

test("a quiz that is saved while an older one is still being read counts", async () => {
  await writeQuiz("user_ada", quiz);
  const reading = readQuiz("user_ada", "practice");
  await Promise.resolve(); // The read has begun.
  void takeFromAccount("user_ada", "practice", () => yes);

  expect(await reading).toEqual(yes);
});

test("without an account, there are no notes", async () => {
  await writeQuiz(null, quiz);
  await changeQuiz(null, quiz, yes);
  await writeQuiz(null, newer, yes);
  await changeQuiz(null, newer, null);

  expect(await unsent(null)).toEqual({});
});

test("an account can take the browser's own unfinished quizzes, but not a finished one or one of another account", async () => {
  const exam = start("exam", "2026-12-16T21:45:00.000Z", "exam");
  await writeQuiz("user_ada", newer);
  await writeQuiz(null, exam);
  await writeQuiz(null, yes);
  expect(await localQuizzes.read()).toEqual([exam, yes].map(toAccountQuiz));

  const second = answerQuestion(nextQuestion(yes), [0], NOW);
  await writeQuiz(null, second); // Every question has an answer, but "See results" is left.
  expect((await localQuizzes.read()).at(1)?.finished_at).toBe(NOW);

  await writeQuiz(null, nextQuestion(second));
  expect(await localQuizzes.read()).toEqual([toAccountQuiz(exam)]);
});

test("once an account has a quiz, it goes from the browser's own, unless another tab has got further", async () => {
  const saved = () => readQuiz(null, "practice");
  await writeQuiz(null, yes);
  const another = toAccountQuiz(answerQuestion(newer, [0], NOW));
  await localQuizzes.remove(another);
  await localQuizzes.remove(toAccountQuiz(quiz)); // It had no answer yet when it was sent.
  expect(await saved()).toEqual(yes);

  await localQuizzes.remove(toAccountQuiz(yes));
  expect(await saved()).toBeNull();

  const finished = nextQuestion(
    answerQuestion(nextQuestion(yes), [0], "2026-12-16T21:45:00.000Z"),
  );
  await writeQuiz(null, finished);
  await writeQuiz("user_ada", finished);
  await localQuizzes.remove(toAccountQuiz(finished));
  expect(await saved()).toBeNull(); // Its results are in the account now.
  expect(await readQuiz("user_ada", "practice")).toEqual(finished);
});

test("without IndexedDB, every step counts", async () => {
  vi.stubGlobal("indexedDB", undefined);
  expect(await changeQuiz(null, quiz, yes)).toBe(yes);
  expect(await changeQuiz(null, yes, null)).toBeNull();
});
