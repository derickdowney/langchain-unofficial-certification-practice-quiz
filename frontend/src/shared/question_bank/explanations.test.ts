import { expect, test } from "vitest";
import {
  BANK_FORMAT,
  type BankQuestion,
  type QuestionBank,
} from "@/shared/question_bank/bank";
import { withLatestExplanations } from "@/shared/question_bank/explanations";

/** As in a quiz that was saved before there were explanations, with its choices shuffled. */
const SAVED: BankQuestion = {
  id: "sky",
  revision_id: 1,
  type: "single_choice",
  section: "build",
  topic: ["Course", "Old name"],
  prompt: "What color is the sky?",
  choices: [
    { id: 1, text: "Blue", correct: true },
    { id: 0, text: "Red", correct: false },
  ],
  tags: [],
};

const EXPLAINED = {
  explanation: "Air scatters blue light.",
  sources: ["[The sky](https://example.com/sky)"],
};

/** The same question in the bank as it is now. */
const LATEST: BankQuestion = {
  ...SAVED,
  ...EXPLAINED,
  revision_id: 2,
  topic: ["Course", "New name"],
  choices: SAVED.choices.toReversed(),
};

const bank = (...questions: BankQuestion[]): QuestionBank => ({
  format: BANK_FORMAT,
  version: "b",
  topics: [],
  questions,
});

test("a saved question gets the bank's explanation and sources, and nothing else", () => {
  const other = { ...SAVED, id: "sea", ...EXPLAINED, explanation: "No." };
  expect(withLatestExplanations([SAVED], bank(other, LATEST))).toEqual([
    { ...SAVED, ...EXPLAINED },
  ]);
});

test("a newer explanation replaces the one that the quiz was saved with", () => {
  const saved = { ...SAVED, explanation: "An old one.", sources: [] };
  expect(withLatestExplanations([saved], bank(LATEST))).toEqual([
    { ...SAVED, ...EXPLAINED },
  ]);
});

const [red, blue] = LATEST.choices;

test.each<[string, QuestionBank | null]>([
  ["the bank isn't there", null],
  ["the bank no longer has the question", bank()],
  ["its text has changed", bank({ ...LATEST, prompt: "What color is it?" })],
  [
    "a choice has another text",
    bank({ ...LATEST, choices: [{ ...red, text: "Pink" }, blue] }),
  ],
  [
    "another choice is right",
    bank({
      ...LATEST,
      choices: [red, blue].map((c) => ({ ...c, correct: !c.correct })),
    }),
  ],
  [
    "it has one more choice",
    bank({ ...LATEST, choices: [red, blue, { ...red, id: 2, text: "Pink" }] }),
  ],
  ["one of its choices is gone", bank({ ...LATEST, choices: [blue] })],
])("a saved question keeps what it had if %s", (_name, latest) => {
  const saved = { ...SAVED, explanation: "Its own.", sources: ["A book"] };
  expect(withLatestExplanations([saved], latest)).toEqual([saved]);
});
