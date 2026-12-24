import { expect, test } from "vitest";
import {
  answeredQuestions,
  answerQuestion,
  isFinished,
  nextQuestion,
  quizAttributes,
  startQuiz,
  toAttempt,
  type Quiz,
} from "@/features/take_quiz/logic";
import {
  BANK_FORMAT,
  type BankQuestion,
  type QuestionBank,
  type QuestionType,
} from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";

/** When the test quizzes start. */
const STARTED_AT = "2026-12-16T21:43:42.000Z";

function question(
  id: string,
  type: QuestionType,
  texts: string[],
): BankQuestion {
  return {
    id,
    revision_id: 1,
    type,
    section: "build",
    topic: ["Course"],
    prompt: id,
    choices: texts.map((text, i) => ({ id: i, text, correct: i === 0 })),
    tags: [],
  };
}

const bank: QuestionBank = {
  format: BANK_FORMAT,
  version: "a",
  topics: [["Course"]],
  questions: [
    question("one", "single_choice", ["A", "B", "C", "D"]),
    question("two", "true_false", ["True", "False"]),
    question("three", "multiple_select", ["A", "B", "C", "D"]),
  ],
};

// The setup screen picks and shuffles the questions. These are reversed.
const request = {
  mode: "practice" as const,
  bank,
  settings: DEFAULT_SETTINGS,
  questions: bank.questions.toReversed(),
};

test("a quiz asks the requested questions, as they are, with nothing answered", () => {
  const quiz = startQuiz("quiz-1", STARTED_AT, request);

  expect(quiz).toEqual({
    id: "quiz-1",
    startedAt: STARTED_AT,
    mode: "practice",
    bankVersion: "a",
    topics: [["Course"]],
    settings: DEFAULT_SETTINGS,
    questions: request.questions,
    answers: [],
    position: 0,
  });
});

test("the quiz's attributes describe its settings", () => {
  const all = quizAttributes(startQuiz("quiz-1", STARTED_AT, request));
  expect(all).toEqual({
    "quiz.id": "quiz-1",
    "quiz.mode": "practice",
    "quiz.order": "shuffled",
    "quiz.topics": "all",
    "quiz.tags": "all",
    "quiz.only": "all",
    "quiz.question_count": 3,
    "bank.version": "a",
  });

  const chosen = quizAttributes(
    startQuiz("quiz-2", STARTED_AT, {
      ...request,
      settings: {
        ...DEFAULT_SETTINGS,
        order: "by_topic",
        topics: [["Course A", "Module 1"], ["Course B"]],
        tags: ["cli", "mcp"],
        only: "missed",
        length: 2,
      },
    }),
  );
  expect(chosen).toMatchObject({
    "quiz.order": "by_topic",
    "quiz.topics": "Course A → Module 1; Course B",
    "quiz.tags": "cli; mcp",
    "quiz.only": "missed",
    "quiz.max_questions": 2,
  });
});

test("an unfinished quiz from before the later choices goes on", () => {
  const settings = { topics: [], order: "shuffled" as const, length: null };
  const quiz = startQuiz("quiz-1", STARTED_AT, { ...request, settings });
  expect(quizAttributes(quiz)).toMatchObject({
    "quiz.tags": "all",
    "quiz.only": "all",
  });
});

test("the first answer to a question counts", () => {
  const answered = answerQuestion(
    startQuiz("quiz-1", STARTED_AT, request),
    [1],
  );
  expect(answered.answers).toEqual([[1]]);
  expect(answerQuestion(answered, [0])).toBe(answered);
});

test("nextQuestion waits for an answer", () => {
  const quiz = startQuiz("quiz-1", STARTED_AT, request);
  expect(nextQuestion(quiz)).toBe(quiz);
  expect(nextQuestion(answerQuestion(quiz, [0])).position).toBe(1);
});

test("the quiz is finished after the last question", () => {
  let quiz = startQuiz("quiz-1", STARTED_AT, request);
  for (const choice of [0, 1, 2]) {
    expect(isFinished(quiz)).toBe(false);
    quiz = nextQuestion(answerQuestion(quiz, [choice]));
  }

  expect(isFinished(quiz)).toBe(true);
  expect(quiz.answers).toEqual([[0], [1], [2]]);
  expect(answerQuestion(quiz, [0])).toBe(quiz);
  expect(nextQuestion(quiz)).toBe(quiz);
});

test("an attempt has every answer in quiz order, graded, with its revision", () => {
  let quiz = startQuiz("quiz-1", STARTED_AT, {
    ...request,
    // Shuffled choices: the grading goes by the ids, not by the places, which are saved too.
    questions: request.questions.map((question, i) => ({
      ...question,
      revision_id: 10 + i,
      choices: question.choices.toReversed(),
    })),
  });
  for (const selected of [[0], [0], [0, 1]]) {
    quiz = nextQuestion(answerQuestion(quiz, selected));
  }

  expect(toAttempt(quiz, "2026-12-16T21:50:00.000Z")).toEqual({
    id: "quiz-1",
    mode: "practice",
    settings: DEFAULT_SETTINGS,
    bank_version: "a",
    started_at: STARTED_AT,
    finished_at: "2026-12-16T21:50:00.000Z",
    answers: [
      {
        question_id: "three",
        revision_id: 10,
        choice_order: [3, 2, 1, 0],
        selected: [0],
        correct: true,
      },
      {
        question_id: "two",
        revision_id: 11,
        choice_order: [1, 0],
        selected: [0],
        correct: true,
      },
      {
        question_id: "one",
        revision_id: 12,
        choice_order: [3, 2, 1, 0],
        selected: [0, 1],
        correct: false,
      },
    ],
  });
});

test("an unfinished exam from before the choice of topics goes on", () => {
  let quiz: Quiz = {
    ...startQuiz("exam-1", STARTED_AT, {
      ...request,
      mode: "exam",
      questions: [bank.questions[1]],
    }),
    settings: null,
  };
  expect(quizAttributes(quiz)).toMatchObject({
    "quiz.order": "by_section",
    "quiz.topics": "all",
    "quiz.tags": "all",
    "quiz.only": "all",
  });
  quiz = nextQuestion(answerQuestion(quiz, [1]));

  expect(toAttempt(quiz, STARTED_AT)).toMatchObject({
    mode: "exam",
    settings: null,
    answers: [{ question_id: "two", selected: [1], correct: false }],
  });
});

test("answeredQuestions pairs each question with its answer", () => {
  let quiz = nextQuestion(
    answerQuestion(startQuiz("quiz-1", STARTED_AT, request), [1]),
  );
  expect(answeredQuestions(quiz)).toEqual([
    { question: quiz.questions[0], selected: [1] },
  ]);

  quiz = answerQuestion(quiz, [0, 2]);
  expect(answeredQuestions(quiz)[1]).toEqual({
    question: quiz.questions[1],
    selected: [0, 2],
  });
});
