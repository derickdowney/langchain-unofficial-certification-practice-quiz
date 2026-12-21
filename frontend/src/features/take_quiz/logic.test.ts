import { expect, test } from "vitest";
import {
  actionForKey,
  answeredQuestions,
  answerQuestion,
  isFinished,
  nextQuestion,
  quizAttributes,
  startQuiz,
  toAttempt,
  type CardState,
  type KeyPress,
} from "@/features/take_quiz/logic";
import type {
  BankQuestion,
  QuestionBank,
  QuestionType,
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
  format: 1,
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
        length: 2,
      },
    }),
  );
  expect(chosen).toMatchObject({
    "quiz.order": "by_topic",
    "quiz.topics": "Course A → Module 1; Course B",
    "quiz.max_questions": 2,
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
    // Shuffled choices: the grading goes by the ids, not by the places.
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
      { question_id: "three", revision_id: 10, selected: [0], correct: true },
      { question_id: "two", revision_id: 11, selected: [0], correct: true },
      { question_id: "one", revision_id: 12, selected: [0, 1], correct: false },
    ],
  });
});

test("an exam's attempt has no settings", () => {
  let quiz = startQuiz("exam-1", STARTED_AT, {
    ...request,
    mode: "exam",
    settings: null,
    questions: [bank.questions[1]],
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

/** A key pressed on its own. `key` is the character it types, as in a KeyboardEvent. */
function press(key: string, more: Partial<KeyPress> = {}): KeyPress {
  return {
    key,
    code: "",
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    repeat: false,
    isComposing: false,
    ...more,
  };
}

const single: CardState = {
  type: "single_choice",
  choiceCount: 4,
  answered: false,
  tickedCount: 0,
};
const trueFalse: CardState = { ...single, type: "true_false", choiceCount: 2 };
const multiple: CardState = {
  ...single,
  type: "multiple_select",
  choiceCount: 9,
};
const ticked: CardState = { ...multiple, tickedCount: 1 };
const answered: CardState = { ...single, answered: true };

test("a number answers with the choice in that place", () => {
  expect(actionForKey(press("1"), "other", single)).toEqual({
    action: "pick",
    choice: 0,
  });
  expect(actionForKey(press("4"), "button", single)).toEqual({
    action: "pick",
    choice: 3,
  });
  expect(actionForKey(press("2"), "other", trueFalse)).toEqual({
    action: "pick",
    choice: 1,
  });
});

test("a number does nothing without a choice in its place, or once answered", () => {
  expect(actionForKey(press("5"), "other", single)).toBeNull();
  expect(actionForKey(press("3"), "other", trueFalse)).toBeNull();
  expect(actionForKey(press("0"), "other", single)).toBeNull();
  expect(actionForKey(press("1"), "other", answered)).toBeNull();
});

test("in multiple select, a number ticks or unticks, and Enter submits once one is ticked", () => {
  expect(actionForKey(press("9"), "checkbox", multiple)).toEqual({
    action: "toggle",
    choice: 8,
  });
  expect(actionForKey(press("Enter"), "other", multiple)).toBeNull();
  expect(actionForKey(press("Enter"), "other", ticked)).toEqual({
    action: "submit",
  });
  // A checkbox does nothing with Enter itself.
  expect(actionForKey(press("Enter"), "checkbox", ticked)).toEqual({
    action: "submit",
  });
  expect(actionForKey(press(" "), "other", ticked)).toBeNull();
});

test("once the question is answered, Enter or Space moves on", () => {
  expect(actionForKey(press("Enter"), "other", answered)).toEqual({
    action: "next",
  });
  expect(actionForKey(press(" "), "other", answered)).toEqual({
    action: "next",
  });
  expect(actionForKey(press("Enter"), "other", single)).toBeNull();
  expect(actionForKey(press(" "), "other", single)).toBeNull();
});

test("a focused button keeps its own Enter and Space, and a checkbox its Space", () => {
  for (const key of ["Enter", " "]) {
    expect(actionForKey(press(key), "button", answered)).toBeNull();
    expect(actionForKey(press(key), "button", ticked)).toBeNull();
  }
  expect(actionForKey(press(" "), "checkbox", ticked)).toBeNull();
});

test("keys held with Shift, Ctrl, Alt or Cmd do nothing, nor do repeats and composing", () => {
  for (const more of [
    { shiftKey: true },
    { ctrlKey: true },
    { altKey: true },
    { metaKey: true },
    { repeat: true },
    { isComposing: true },
  ]) {
    expect(actionForKey(press("1", more), "other", single)).toBeNull();
    expect(actionForKey(press("Enter", more), "other", answered)).toBeNull();
  }
});

test("a key in the top row gives its number, whatever it types", () => {
  // The 1 and 4 keys of a French keyboard.
  expect(actionForKey(press("&", { code: "Digit1" }), "other", single)).toEqual(
    { action: "pick", choice: 0 },
  );
  expect(actionForKey(press("'", { code: "Digit4" }), "other", single)).toEqual(
    { action: "pick", choice: 3 },
  );
  expect(
    actionForKey(press("à", { code: "Digit0" }), "other", single),
  ).toBeNull();
  expect(
    actionForKey(press("a", { code: "KeyA" }), "other", single),
  ).toBeNull();
  // The keypad's 2 with Num Lock off.
  const down = press("ArrowDown", { code: "Numpad2" });
  expect(actionForKey(down, "other", single)).toBeNull();
});
