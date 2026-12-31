import { expect, test } from "vitest";
import {
  inWords,
  itOrThem,
  movingText,
} from "@/features/import_local_history/logic";
import type { AccountQuiz } from "@/shared/attempts/attempt";
import { BANK_FORMAT, type QuestionBank } from "@/shared/question_bank/bank";
import type { QuizMode } from "@/shared/quiz_settings";

const TOPICS = ["Agents", "Memory", "Tools"];

/** One question for each topic. */
const bank: QuestionBank = {
  format: BANK_FORMAT,
  version: "a",
  topics: TOPICS.map((topic) => [topic]),
  questions: TOPICS.map((topic, i) => ({
    id: topic,
    revision_id: i + 1,
    type: "true_false",
    section: "build",
    topic: [topic],
    prompt: topic,
    choices: [],
    tags: [],
  })),
};

/** It asks the question of each topic, and these answers are right. */
function quiz(
  mode: QuizMode,
  right: string[],
  finished_at: string | null = "2026-12-16T21:50:00.000Z",
): AccountQuiz {
  return {
    id: mode,
    mode,
    settings: null,
    bank_version: "a",
    started_at: "2026-12-16T21:43:42.000Z",
    finished_at,
    answers: TOPICS.map((question_id, i) => ({
      question_id,
      revision_id: i + 1,
      selected: [0],
      correct: right.includes(question_id),
    })),
  };
}

const practice = quiz("practice", TOPICS); // Without any star, because practice wins none.
const exam = quiz("exam", ["Agents"]);
const openExam = quiz("exam", TOPICS, null);
const openPractice = quiz("practice", [], null);

test.each([
  ["There is a finished quiz.", [practice]],
  ["There is a finished quiz with a gold star.", [exam]],
  ["There are 2 finished quizzes.", [practice, practice]],
  [
    "There are 3 finished quizzes with 2 gold stars.",
    [practice, exam, quiz("exam", ["Agents", "Tools"])],
  ],
  ["There is an unfinished exam.", [openExam]],
  [
    "There is an unfinished practice quiz, and an unfinished exam.",
    [openPractice, openExam],
  ],
  [
    "There is a finished quiz with a gold star, and an unfinished practice quiz.",
    [openPractice, exam],
  ],
  [
    "There are 2 finished quizzes with a gold star, an unfinished exam, and an unfinished practice quiz.",
    [practice, openExam, exam, openPractice],
  ],
])("%s", (sentence, quizzes) => {
  expect(inWords(quizzes, bank)).toBe(sentence);
});

test("the words are right for a single quiz, too", () => {
  expect([1, 2].map(itOrThem)).toEqual(["it", "them"]);
  expect(movingText(1, 1)).toBe("Moving it…");
  expect(movingText(1, 0)).toBe("Moving it…");
  expect(movingText(12, 12)).toBe("Moving them… 12 left");
  expect(movingText(12, 1)).toBe("Moving them… 1 left");
  expect(movingText(12, 0)).toBe("Moving them…"); // The account is loaded again.
});
