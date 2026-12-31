import { expect, test } from "vitest";
import {
  answeredQuestions,
  answerQuestion,
  isAhead,
  isFinished,
  nextQuestion,
  quizAttributes,
  quizNotice,
  showsNotice,
  startQuiz,
  toAccountQuiz,
  toAttempt,
  toQuiz,
  type Quiz,
} from "@/features/take_quiz/logic";
import {
  BANK_FORMAT,
  type BankQuestion,
  type QuestionBank,
  type QuestionType,
} from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";

/** When the test quizzes start, and when their questions get an answer. */
const STARTED_AT = "2026-12-16T21:43:42.000Z";
const NOW = "2026-12-16T21:45:00.000Z";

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
    NOW,
  );
  expect(answered.answers).toEqual([[1]]);
  expect(answerQuestion(answered, [0], NOW)).toBe(answered);
});

test("nextQuestion waits for an answer", () => {
  const quiz = startQuiz("quiz-1", STARTED_AT, request);
  expect(nextQuestion(quiz)).toBe(quiz);
  expect(nextQuestion(answerQuestion(quiz, [0], NOW)).position).toBe(1);
});

/** The first question answered with choice 0, and the second one on screen. */
const mine: Quiz = {
  ...startQuiz("quiz-1", STARTED_AT, request),
  answers: [[0]],
  position: 1,
};
const LATER = "2026-12-16T21:43:43.000Z";

test.each<{ name: string; saved: Quiz; ahead: boolean; notice?: string }>([
  { name: "the same", saved: { ...mine }, ahead: false },
  {
    name: "from before the last step",
    saved: { ...mine, position: 0 },
    ahead: false,
  },
  {
    name: "from before the first answer",
    saved: { ...mine, answers: [], position: 0 },
    ahead: false,
  },
  {
    name: "one answer further",
    saved: { ...mine, answers: [[0], [0, 2]] },
    ahead: true,
    notice: "An answer was already submitted for question 2 in another tab.",
  },
  {
    name: "two answers further",
    saved: { ...mine, answers: [[0], [1], [1]], position: 3 },
    ahead: true,
    notice: "An answer was already submitted for question 2 in another tab.",
  },
  {
    name: "with another answer to the same question",
    saved: { ...mine, answers: [[1]], position: 0 },
    ahead: true,
    notice: "An answer was already submitted for question 1 in another tab.",
  },
  {
    name: "on the next question, with the same answers",
    saved: { ...mine, position: 2 },
    ahead: true,
  },
  {
    name: "a quiz that started later",
    saved: { ...mine, id: "quiz-2", startedAt: LATER, answers: [] },
    ahead: true,
    notice: "You started this quiz in another tab.",
  },
])("the saved quiz is $name", ({ saved, ahead, notice }) => {
  expect(isAhead(saved, mine)).toBe(ahead);
  expect(
    quizNotice(saved, mine, "in another tab")?.text.slice(0, notice?.length),
  ).toBe(notice);
});

test("the notice stays up to the first question that has no answer yet", () => {
  // The other tab has also answered question 2, but not gone on from it.
  const saved = { ...mine, answers: [[0], [1]] };
  const notice = quizNotice(saved, mine, "in another tab")!;
  const at = (position: number) => ({ ...saved, position });
  expect([1, 2, 3].map((place) => showsNotice(at(place), notice))).toEqual([
    true,
    true,
    false,
  ]);
  expect(showsNotice({ ...at(1), id: "quiz-2" }, notice)).toBe(false);
});

test("a quiz that started earlier is never ahead, however far it got", () => {
  const newer = { ...mine, id: "quiz-2", startedAt: LATER, answers: [] };
  expect(isAhead(mine, newer)).toBe(false);
});

test("the quiz is finished after the last question", () => {
  let quiz = startQuiz("quiz-1", STARTED_AT, request);
  for (const choice of [0, 1, 2]) {
    expect(isFinished(quiz)).toBe(false);
    quiz = nextQuestion(answerQuestion(quiz, [choice], NOW));
  }

  expect(isFinished(quiz)).toBe(true);
  expect(quiz.answers).toEqual([[0], [1], [2]]);
  expect(answerQuestion(quiz, [0], NOW)).toBe(quiz);
  expect(nextQuestion(quiz)).toBe(quiz);
});

test("the quiz ends when the last question gets its answer", () => {
  const at = (minute: number) => `2026-12-16T21:5${minute}:00.000Z`;
  let quiz = startQuiz("quiz-1", STARTED_AT, request);
  quiz = nextQuestion(answerQuestion(quiz, [0], at(1)));
  quiz = nextQuestion(answerQuestion(quiz, [1], at(2)));
  expect(quiz.finishedAt).toBeUndefined();

  quiz = answerQuestion(quiz, [2], at(3));

  expect(quiz.finishedAt).toBe(at(3));
  expect(answerQuestion(quiz, [2], at(4))).toBe(quiz);
  expect(nextQuestion(quiz).finishedAt).toBe(at(3)); // "See results"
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
    quiz = nextQuestion(answerQuestion(quiz, selected, NOW));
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
  quiz = nextQuestion(answerQuestion(quiz, [1], NOW));

  expect(toAttempt(quiz, STARTED_AT)).toMatchObject({
    mode: "exam",
    settings: null,
    answers: [{ question_id: "two", selected: [1], correct: false }],
  });
});

test("an account gets a quiz before it's finished, with its open questions at the end", () => {
  let quiz = startQuiz("quiz-1", STARTED_AT, request);
  const open = (question_id: string, choice_order: number[]) => ({
    question_id,
    revision_id: 1,
    choice_order,
    selected: null,
    correct: null,
  });
  const [three, two, one] = [
    open("three", [0, 1, 2, 3]),
    open("two", [0, 1]),
    open("one", [0, 1, 2, 3]),
  ];
  const attempt = {
    id: "quiz-1",
    mode: "practice",
    settings: DEFAULT_SETTINGS,
    bank_version: "a",
    started_at: STARTED_AT,
    finished_at: null,
  };
  expect(toAccountQuiz(quiz)).toEqual({
    ...attempt,
    answers: [three, two, one],
  });

  quiz = nextQuestion(answerQuestion(quiz, [0], NOW));
  expect(toAccountQuiz(quiz)).toEqual({
    ...attempt,
    answers: [{ ...three, selected: [0], correct: true }, two, one],
  });

  quiz = nextQuestion(answerQuestion(quiz, [1], NOW));
  quiz = answerQuestion(quiz, [0], NOW);
  expect(toAccountQuiz(quiz)).toEqual(toAttempt(quiz, NOW));
});

test("a quiz comes back from an account just as it was, at its first question without an answer", () => {
  const quiz = startQuiz("quiz-1", STARTED_AT, request);
  const back = (current: Quiz) =>
    toQuiz(toAccountQuiz(current), current.questions, current.topics);
  expect(back(quiz)).toEqual(quiz);

  const answered = answerQuestion(quiz, [1], NOW);
  expect(back(answered)).toEqual(nextQuestion(answered));

  const old = { ...quiz, mode: "exam" as const, settings: null };
  expect(back(old)).toEqual(old); // From before the choice of topics.
});

test("the notice says where it was", () => {
  const where = "on another device";
  const further = { ...mine, answers: [[0], [0, 2]] };
  expect(quizNotice(further, mine, where)?.text).toBe(
    "An answer was already submitted for question 2 on another device.",
  );
  const other = { ...mine, id: "quiz-2" };
  expect(quizNotice(other, mine, where)?.text).toBe(
    "You started this quiz on another device. It replaced the one that was open here.",
  );
});

test("answeredQuestions pairs each question with its answer", () => {
  let quiz = nextQuestion(
    answerQuestion(startQuiz("quiz-1", STARTED_AT, request), [1], NOW),
  );
  expect(answeredQuestions(quiz)).toEqual([
    { question: quiz.questions[0], selected: [1] },
  ]);

  quiz = answerQuestion(quiz, [0, 2], NOW);
  expect(answeredQuestions(quiz)[1]).toEqual({
    question: quiz.questions[1],
    selected: [0, 2],
  });
});
