import { expect, test, type Page } from "@playwright/test";

interface Question {
  /** Part of the prompt, enough to recognize it. */
  prompt: string;
  /** The choices to pick. */
  pick: string[];
  multiple?: boolean;
  /** Answered wrong on purpose. */
  wrong?: boolean;
}

// The questions in e2e/content/. The quiz asks them in a random order.
const QUESTIONS: Question[] = [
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

/** The window of about the smallest phone in use. */
const SMALL_PHONE = { width: 320, height: 568 };

/** Every test starts in a clean browser, so the disclaimer always comes first. */
async function acceptDisclaimer(page: Page) {
  await page.getByRole("button", { name: "I understand" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

async function questionOnScreen(page: Page): Promise<Question> {
  for (const question of QUESTIONS) {
    const choices = page.getByRole("group", { name: question.prompt });
    if ((await choices.count()) === 1) {
      return question;
    }
  }
  throw new Error("The question on screen isn't in QUESTIONS");
}

async function answer(page: Page, { pick, multiple }: Question) {
  for (const name of pick) {
    await page
      .getByRole(multiple ? "checkbox" : "button", { name, exact: true })
      .click();
  }
  if (multiple) {
    await page.getByRole("button", { name: "Submit" }).click();
  }
}

test("a visitor accepts the disclaimer, takes the quiz and sees the results", async ({
  page,
}) => {
  await page.goto("/");
  const dialog = page.getByRole("dialog");
  const start = page.getByRole("button", { name: "Start quiz" });
  await expect(page.getByRole("status")).toHaveText("10 questions");
  await expect(dialog).toBeVisible();

  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  // The dialog covers the page, so the button can't be clicked yet.
  await expect(start.click({ trial: true, timeout: 1000 })).rejects.toThrow();

  await acceptDisclaimer(page);
  await start.click();

  const seen = new Set<string>();
  for (let number = 1; number <= QUESTIONS.length; number++) {
    await expect(
      page.getByRole("heading", { name: `Question ${number} of 10` }),
    ).toBeVisible();
    const question = await questionOnScreen(page);
    seen.add(question.prompt);

    await answer(page, question);

    await expect(page.getByRole("status")).toHaveText(
      question.wrong ? "Incorrect" : "Correct",
    );
    await page
      .getByRole("button", {
        name: number < QUESTIONS.length ? "Next question" : "See results",
      })
      .click();
  }
  expect(seen.size).toBe(QUESTIONS.length);

  await expect(
    page.getByRole("heading", { name: "Your results" }),
  ).toBeVisible();
  await expect(page.getByText("Your score: 80%")).toBeVisible();
  await expect(
    page.getByText("Out of 10 total questions, you got 8 correct and 2 wrong."),
  ).toBeVisible();
  const rowsOf = (table: string) =>
    page.getByRole("table", { name: table }).getByRole("row");
  await expect(rowsOf("Topics with Any Incorrect Answers")).toHaveText([
    /Course A → Module 1 → Topic One\s*1 of 2$/,
    /Course B → Module 1 → Topic Four\s*1 of 2$/,
  ]);
  await expect(rowsOf("Topics with All Correct Answers")).toHaveText([
    /Course A → Module 1 → Topic Two → Subtopic Alpha\s*2 of 2$/,
    /Course A → Module 1 → Topic Two → Subtopic Beta\s*2 of 2$/,
    /Course A → Module 2 → Topic Three\s*2 of 2$/,
  ]);
});

test("a visitor takes the whole quiz with the keyboard alone", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("10 questions");
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.keyboard.press("Enter"); // "I understand" has the focus.
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText(/^Press Enter to start\./)).toBeVisible();
  await page.keyboard.press("Enter");

  for (let number = 1; number <= QUESTIONS.length; number++) {
    await expect(
      page.getByRole("heading", { name: `Question ${number} of 10` }),
    ).toBeVisible();
    const question = await questionOnScreen(page);

    for (const name of question.pick) {
      const choice = page.getByRole(question.multiple ? "checkbox" : "button", {
        name,
        exact: true,
      });
      const key = (await choice.getAttribute("aria-keyshortcuts")) ?? "";
      expect(key).toMatch(/^[1-9]$/);
      // The number on screen is the key. A checkbox's number is next to it, in its label.
      const shown = question.multiple ? choice.locator("..") : choice;
      await expect(shown.locator("kbd")).toHaveText(key);
      await page.keyboard.press(key);
    }
    if (question.multiple) {
      await page.keyboard.press("Enter");
    }

    await expect(page.getByRole("status")).toHaveText(
      question.wrong ? "Incorrect" : "Correct",
    );
    await page.keyboard.press(number % 2 === 1 ? "Enter" : "Space");
  }

  await expect(
    page.getByRole("heading", { name: "Your results" }),
  ).toBeVisible();
  await expect(page.getByText("Your score: 80%")).toBeVisible();
  await expect(
    page.getByText("Out of 10 total questions, you got 8 correct and 2 wrong."),
  ).toBeVisible();
});

// The unit tests don't load the CSS, so only this one sees the colors and the signs.
test("each choice looks picked right, picked wrong, missed or left alone", async ({
  page,
}) => {
  await page.goto("/");
  await acceptDisclaimer(page);
  await page.getByRole("button", { name: "Start quiz" }).click();

  // Answers the questions that come before the one with 2 and 4 as its correct choices.
  for (let number = 1; number <= QUESTIONS.length; number++) {
    await expect(
      page.getByRole("heading", { name: `Question ${number} of 10` }),
    ).toBeVisible();
    const question = await questionOnScreen(page);
    if (question.prompt === "Select all the even numbers.") {
      await answer(page, { ...question, pick: ["2", "3"] });
      break;
    }
    await answer(page, question);
    await page.getByRole("button", { name: "Next question" }).click();
  }

  // These are the full names, so a screen reader doesn't read out the signs.
  const names = [
    /^2 Your answer: correct$/,
    /^3 Your answer: incorrect$/,
    /^4 Correct answer you missed$/,
    /^7$/,
  ];
  const backgrounds = new Set<string>();
  for (const name of names) {
    const choice = page.getByRole("checkbox", { name }).locator("..");
    await expect(choice).toBeVisible();
    backgrounds.add(
      await choice.evaluate((label) => {
        const window = label.ownerDocument.defaultView!;
        return window.getComputedStyle(label).backgroundColor;
      }),
    );
  }
  expect(backgrounds.size).toBe(names.length); // No two look the same.

  for (const [words, sign] of [
    ["Your answer: correct", /✓/],
    ["Your answer: incorrect", /✗/],
    ["Correct answer you missed", "none"],
    ["Incorrect", /✗/], // The verdict on the whole question.
  ] as const) {
    await expect(page.getByText(words, { exact: true })).toHaveCSS(
      "content",
      sign,
      { pseudo: "before" },
    );
  }
});

test("the browser tab has an icon", async ({ page }) => {
  await page.goto("/");
  const file = await page.locator('link[rel="icon"]').getAttribute("href");
  const icon = await page.request.get(file!);
  // A wrong address would get index.html.
  expect(icon.headers()["content-type"]).toBe("image/png");
});

test("the footer's button changes the theme, and the browser remembers it", async ({
  page,
}) => {
  const white = "rgb(255, 255, 255)";
  const dark = "rgb(20, 20, 20)";
  const body = page.locator("body");
  await page.goto("/");
  await acceptDisclaimer(page);
  await expect(page.getByRole("contentinfo")).toBeInViewport({ ratio: 1 });

  // At first the page follows the device.
  await expect(body).toHaveCSS("background-color", white);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(body).toHaveCSS("background-color", dark);
  await page.emulateMedia({ colorScheme: "light" });
  await page.getByRole("button", { name: "Theme: system" }).click();
  await expect(body).toHaveCSS("background-color", dark);

  // The click left the focus alone, so the keyboard still works as before it.
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Question 1 of 10" }),
  ).toBeVisible();

  // The page is dark before the app's code runs. Otherwise it would flash white on every visit.
  await page.route("**/*.js", (route) => route.abort());
  await page.reload();
  await expect(page.locator("#root")).toBeEmpty();
  await expect(body).toHaveCSS("background-color", dark);
});

// The disclaimer once filled most of a phone's screen. The unit tests have no layout, so only this one
// sees how much room it takes.
test("on a small phone, the disclaimer fits, and then leaves room for the page", async ({
  page,
}) => {
  await page.setViewportSize(SMALL_PHONE);
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("10 questions");
  const dialog = page.getByRole("dialog");
  for (const part of [
    dialog.getByRole("heading"),
    dialog.getByRole("button", { name: "I understand" }),
  ]) {
    await expect(part).toBeInViewport({ ratio: 1 }); // So the dialog doesn't have to scroll.
  }

  await acceptDisclaimer(page);
  const banner = page.getByRole("complementary", { name: "Disclaimer" });
  await expect(banner).toHaveText(/^Not affiliated with LangChain/);
  const { height } = (await banner.boundingBox())!;
  expect(height).toBeLessThan(70); // One line, or two where the font is very wide.
  await expect(page.locator(".site-logo")).toBeInViewport({ ratio: 1 });
  for (const mode of [/^Practice Mode/, /^Exam Mode/]) {
    await expect(page.getByRole("radio", { name: mode })).toBeInViewport({
      ratio: 1,
    });
  }
});

// In the window of a small phone, where the last row could cover the options. The unit tests have no
// layout, and no browser that refuses a number by itself.
test("the practice options stay hidden until a visitor opens them", async ({
  page,
}) => {
  await page.setViewportSize(SMALL_PHONE);
  await page.goto("/");
  await acceptDisclaimer(page);
  const line = page.getByText("Practice options");
  const byTopic = page.getByRole("radio", { name: /^By topic/ });
  const most = page.getByRole("spinbutton");
  await expect(page.getByRole("status")).toHaveText("10 questions");
  await expect(line).toBeVisible();
  await expect(byTopic).toBeHidden();
  await expect(most).toBeHidden();

  await line.click();
  const start = page.getByRole("button", { name: "Start quiz" });
  await expect(async () => {
    const [option, button] = [
      await byTopic.boundingBox({ timeout: 1000 }),
      await start.boundingBox({ timeout: 1000 }),
    ];
    expect(option!.y + option!.height).toBeLessThan(button!.y);
  }).toPass({ timeout: 5000 });

  await most.fill("0");
  await line.click();
  await expect(most).toBeHidden();
  await page.getByRole("heading").click(); // So that nothing has the focus.
  await page.keyboard.press("Enter");
  await expect(most).toBeFocused(); // Which opens the options, and is where the browser says why.

  await most.fill("3");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Question 1 of 3" }),
  ).toBeVisible();
});

test("a second visit has no dialog, and doesn't download the questions again", async ({
  page,
}) => {
  await page.goto("/");
  await acceptDisclaimer(page);
  await expect(page.getByRole("status")).toHaveText("10 questions");

  const bankResponse = page.waitForResponse("**/api/question-bank");
  await page.reload();

  expect((await bankResponse).status()).toBe(304);
  await expect(page.getByRole("status")).toHaveText("10 questions");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("a returning visitor can start a quiz while the API is down", async ({
  page,
}) => {
  await page.goto("/");
  await acceptDisclaimer(page);
  await expect(page.getByRole("status")).toHaveText("10 questions");

  await page.route("**/api/**", (route) => route.abort());
  await page.reload();
  await page.getByRole("button", { name: "Start quiz" }).click();

  await expect(
    page.getByRole("heading", { name: "Question 1 of 10" }),
  ).toBeVisible();
});

test("a reload in the middle of a quiz goes on at the same question, even with the API down", async ({
  page,
}) => {
  await page.goto("/");
  await acceptDisclaimer(page);
  await page.getByRole("button", { name: "Start quiz" }).click();

  for (let number = 1; number <= 2; number++) {
    await expect(
      page.getByRole("heading", { name: `Question ${number} of 10` }),
    ).toBeVisible();
    await answer(page, await questionOnScreen(page));
    await page.getByRole("button", { name: "Next question" }).click();
  }
  const third = page.getByRole("heading", { name: "Question 3 of 10" });
  await expect(third).toBeVisible();
  const question = await questionOnScreen(page);
  const choices = page.getByRole("group", { name: question.prompt });
  const order = (await choices.textContent()) ?? "";

  await page.route("**/api/**", (route) => route.abort());
  await page.reload();

  await expect(third).toBeVisible();
  await expect(choices).toHaveText(order);
  await answer(page, question);
  await expect(page.getByRole("status")).toHaveText(
    question.wrong ? "Incorrect" : "Correct",
  );

  await page.goto("/");
  await expect(
    page.getByRole("link", {
      name: "Continue the practice quiz at question 3 of 10",
    }),
  ).toBeVisible();
});
