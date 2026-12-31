import { expect, test } from "vitest";
import { feedbackUrl } from "@/shared/feedback";
import type { BankQuestion } from "@/shared/question_bank/bank";

const QUESTION: BankQuestion = {
  id: "mcp-tool-name-prefix",
  revision_id: 7,
  type: "single_choice",
  section: "build",
  topic: ["Course"],
  prompt: "What is `a + b` & why #1?\n\n```python\nprint(a + b)\n```",
  choices: [],
  tags: [],
};

const fieldsOf = (question: BankQuestion) =>
  Object.fromEntries(new URL(feedbackUrl(question)).searchParams);

test("the form gets the question's first line and its id", () => {
  expect(fieldsOf(QUESTION)).toEqual({
    template: "question.yml",
    title: "What is `a + b` & why #1?",
    question_id: "mcp-tool-name-prefix",
  });
});

test("a very long question still fits into a title on GitHub", () => {
  const prompt = "Why? ".repeat(2000);
  expect(fieldsOf({ ...QUESTION, prompt }).title).toHaveLength(256);
  expect(feedbackUrl({ ...QUESTION, prompt }).length).toBeLessThan(1000);
});

// GitHub says nothing about a name that it doesn't know. The field would just be empty.
test("the form has a field for the id, and can't be sent without it", () => {
  const forms = import.meta.glob<string>(
    "../../../.github/ISSUE_TEMPLATE/*.yml",
    { query: "?raw", import: "default", eager: true },
  );
  const { template } = fieldsOf(QUESTION);
  const form = forms[`../../../.github/ISSUE_TEMPLATE/${template}`];
  const field = form
    .split("- type:")
    .find((part) => /id: question_id$/m.test(part));
  expect(field).toMatch(/required: true$/m);
});
