import { expect, type Locator, type Page } from "@playwright/test";

export interface Question {
  /** Part of the prompt, enough to recognize it. */
  prompt: string;
  /** The choices to pick. */
  pick: string[];
  multiple?: boolean;
  /** The right choices, where `pick` is wrong on purpose. */
  right?: string[];
}

/** The questions in e2e/content/, which every quiz shuffles. */
export const QUESTIONS: Question[] = [
  { prompt: "What color is a clear daytime sky?", pick: ["Blue"] },
  {
    prompt: "Select all the even numbers.",
    pick: ["2"], // Only partly right.
    multiple: true,
    right: ["2", "4"],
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
  { prompt: "The sun is cold.", pick: ["True"], right: ["False"] },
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

/** Presses the key that the screen shows for a control, as a visitor would who reads it there. */
export async function pressKeyOf(control: Locator) {
  // A radio button and a checkbox have it next to them, in their label.
  const isInput = await control.evaluate(({ tagName }) => tagName === "INPUT");
  const cap = (isInput ? control.locator("..") : control).locator("kbd");
  await expect(cap).toBeVisible();
  // Enter and the arrows show a sign, which has no text.
  const keys = await control.getAttribute("aria-keyshortcuts");
  const name = (await cap.textContent()) || keys!.split(" ")[0];
  await control.page().keyboard.press(name);
}

/** None of these covers a part of another. */
export async function expectApart(...parts: Locator[]) {
  const boxes = await Promise.all(parts.map((part) => part.boundingBox()));
  for (const [index, a] of boxes.entries()) {
    for (const b of boxes.slice(index + 1)) {
      const apart =
        a!.x + a!.width <= b!.x ||
        b!.x + b!.width <= a!.x ||
        a!.y + a!.height <= b!.y ||
        b!.y + b!.height <= a!.y;
      expect(apart, JSON.stringify([a, b])).toBe(true);
    }
  }
}
