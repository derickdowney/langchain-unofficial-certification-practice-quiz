import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { feedbackUrl } from "@/shared/feedback";
import type { BankQuestion } from "@/shared/question_bank/bank";
import { recordAction } from "@/shared/telemetry";
import { FeedbackLink } from "@/shared/ui/FeedbackLink";

vi.mock("@/shared/telemetry");

test("it opens the form in a new tab, and records which question it's about", async () => {
  const question: BankQuestion = {
    id: "sky",
    revision_id: 7,
    type: "true_false",
    section: "build",
    topic: ["Course"],
    prompt: "The sky is blue.",
    choices: [],
    tags: [],
  };
  render(<FeedbackLink question={question} />);
  const link = screen.getByRole("link", {
    name: "Suggest a change to this question",
  });
  expect(link).toHaveAttribute("href", feedbackUrl(question));
  expect(link).toHaveAttribute("target", "_blank");
  expect(recordAction).not.toHaveBeenCalled();

  await userEvent.click(link);
  expect(vi.mocked(recordAction).mock.calls).toEqual([
    ["question.feedback", { "question.id": "sky", "question.revision_id": 7 }],
  ]);
});
