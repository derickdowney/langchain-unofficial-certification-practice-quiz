import { randomUUID } from "node:crypto";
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

/** The window of about the smallest phone in use. */
export const SMALL_PHONE = { width: 320, height: 568 };

/**
 * For what sticks to the edge of the window. The text above it can end between two pixels, as the
 * code in one of the questions does, and Chromium then counts a part of a pixel as outside.
 */
export const WHOLE = { ratio: 0.95 };

const isSafari = (page: Page) =>
  page.context().browser()!.browserType().name() === "webkit";

/** Every test starts in a clean browser, so the disclaimer always comes first. */
export async function acceptDisclaimer(page: Page) {
  await page.getByRole("button", { name: "I understand" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

/** WorkOS's emulator, which playwright.config.ts starts. */
const WORKOS_URL = "http://localhost:8002";

/** Makes a new user, because WorkOS's page only lets in someone it knows. It gives back their email. */
export async function createUser(
  page: Page,
  email = `${randomUUID()}@example.com`,
): Promise<string> {
  const response = await page.request.post(
    `${WORKOS_URL}/user_management/users`,
    {
      headers: { Authorization: "Bearer sk_test_default" },
      data: { email, email_verified: true },
    },
  );
  expect(response.status()).toBe(201);
  return email;
}

/** On WorkOS's page: signs in. How that went is on the start page afterwards. */
export async function passWorkOS(page: Page, email: string) {
  await page.locator('input[name="email"]').fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
}

/** It's on the start page and on the history page, if nobody is signed in. It leads to WorkOS's page. */
export const signInLink = (page: Page) =>
  page.getByRole("link", { name: "Sign in" });

/** It's on the start page, if somebody is signed in. */
export const signOutButton = (page: Page) =>
  page.getByRole("button", { name: "Sign out" });

/**
 * Signs in a new user, and gives back their email. With `email`, it's the user of an earlier
 * `signIn`: in another context, that's the same person on another device. It ends on the start
 * page, where the disclaimer is still open on a first visit.
 */
export async function signIn(page: Page, email?: string): Promise<string> {
  const user = email ?? (await createUser(page));
  await page.goto("/api/sign-in"); // Without the link, which is behind the disclaimer at first.
  await passWorkOS(page, user);
  await expect(signOutButton(page)).toBeVisible();
  return user;
}

/** WorkOS answers the next request for a session with 503, no matter which test it comes from. */
export async function breakWorkOSOnce(page: Page) {
  const response = await page.request.post(`${WORKOS_URL}/_emulate/hooks`, {
    data: {
      method: "POST",
      path: "/user_management/authenticate",
      status: 503,
      count: 1,
    },
  });
  expect(response.ok()).toBe(true);
}

/** On the start page, chooses Exam Mode and opens its topics, which are closed at first. */
export async function openExamTopics(page: Page) {
  await page.getByRole("radio", { name: /^Exam Mode/ }).check();
  await page.getByText("Exam topics").click();
}

/** On the start page, chooses an exam of every topic. */
export async function chooseWholeExam(page: Page) {
  await openExamTopics(page);
  for (const course of [/^Placeholder Course A/, /^Placeholder Course B/]) {
    await page.getByRole("checkbox", { name: course }).check();
  }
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
    const submit = page.getByRole("button", { name: "Submit" });
    // Playwright scrolls to what it clicks. In Safari it does so even if the button is in view, because it
    // sticks to the window's edge. A finger doesn't move the page, so the tests must not either.
    await (isSafari(page) ? submit.dispatchEvent("click") : submit.click());
  }
}

/** The last line of every question. It leads to GitHub, so a test that clicks it has to answer for GitHub. */
export const feedbackLink = (page: Page) =>
  page.getByRole("link", { name: "Suggest a change to this question" });

/** Presses the key that the screen shows for a control, as a visitor would who reads it there. */
export async function pressKeyOf(control: Locator) {
  // A checkbox has it next to it, in its label.
  const isInput = await control.evaluate(({ tagName }) => tagName === "INPUT");
  const cap = (isInput ? control.locator("..") : control).locator("kbd");
  await expect(cap).toBeVisible();
  // Enter and the arrows show a sign, which has no text.
  const keys = await control.getAttribute("aria-keyshortcuts");
  const name = (await cap.textContent()) || keys!.split(" ")[0];
  await control.page().keyboard.press(name);
}

/** Like `answer`, with the keys that the screen shows. It gives back the question it answered. */
export async function answerWithKeys(page: Page): Promise<Question> {
  const question = await questionOnScreen(page);
  const role = question.multiple ? "checkbox" : "button";
  for (const name of question.pick) {
    await pressKeyOf(page.getByRole(role, { name, exact: true }));
  }
  if (question.multiple) {
    await pressKeyOf(page.getByRole("button", { name: "Submit" }));
  }
  return question;
}

/** Moves the focus on. In Safari, Tab goes only to text fields, and ⌥Tab goes everywhere. */
export async function pressTab(page: Page) {
  await page.keyboard.press(isSafari(page) ? "Alt+Tab" : "Tab");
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
