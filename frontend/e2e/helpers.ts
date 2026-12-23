import { expect, type Page } from "@playwright/test";

export interface Question {
  /** Part of the prompt, enough to recognize it. */
  prompt: string;
  /** The choices to pick. */
  pick: string[];
  multiple?: boolean;
  /** Answered wrong on purpose. */
  wrong?: boolean;
}

/** The questions in e2e/content/, which every quiz shuffles. */
export const QUESTIONS: Question[] = [
  { prompt: "What color is a clear daytime sky?", pick: ["Blue"] },
  {
    prompt: "Select all the even numbers.",
    pick: ["2"], // Without 4, so it's only partly right.
    multiple: true,
    wrong: true,
  },
  { prompt: "What does this print?", pick: ["5"] },
  { prompt: "Water is wet.", pick: ["True"] },
  {
    prompt: "Which of these creates a Python dictionary?",
    pick: ['{"a": 1}'],
  },
  { prompt: "Which of these is NOT a fruit?", pick: ["Carrot"] },
  {
    prompt: "Select all the numbers greater than 10.",
    pick: ["12"],
    multiple: true,
  },
  { prompt: "How many apples are left?", pick: ["5"] },
  { prompt: "The sun is cold.", pick: ["True"], wrong: true },
  {
    prompt: "Select all the weekend days.",
    pick: ["Saturday", "Sunday"],
    multiple: true,
  },
];

/** Every test starts in a clean browser, so the disclaimer always comes first. */
export async function acceptDisclaimer(page: Page) {
  await page.getByRole("button", { name: "I understand" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

/** It doesn't wait: first make sure that the question is there, by its heading. */
export async function questionOnScreen(page: Page): Promise<Question> {
  for (const question of QUESTIONS) {
    const choices = page.getByRole("group", { name: question.prompt });
    if ((await choices.count()) === 1) {
      return question;
    }
  }
  throw new Error("The question on screen isn't in QUESTIONS");
}

export async function answer(page: Page, { pick, multiple }: Question) {
  for (const name of pick) {
    await page
      .getByRole(multiple ? "checkbox" : "button", { name, exact: true })
      .click();
  }
  if (multiple) {
    await page.getByRole("button", { name: "Submit" }).click();
  }
}
