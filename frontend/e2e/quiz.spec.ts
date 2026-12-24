import {
  devices,
  expect,
  test,
  type Locator,
  type Page,
} from "@playwright/test";
import {
  acceptDisclaimer,
  answer,
  expectApart,
  QUESTIONS,
  questionOnScreen,
  type Question,
} from "./helpers.ts";

/** The window of about the smallest phone in use. */
const SMALL_PHONE = { width: 320, height: 568 };

/**
 * For what sticks to the edge of the window. The text above it can end between two pixels, as the
 * code in one of the questions does, and Chromium then counts a part of a pixel as outside.
 */
const WHOLE = { ratio: 0.95 };

/** Presses the key that the screen shows for a control, as a visitor would who reads it there. */
async function pressKeyOf(control: Locator) {
  // A radio button and a checkbox have it next to them, in their label.
  const isInput = await control.evaluate(({ tagName }) => tagName === "INPUT");
  const cap = (isInput ? control.locator("..") : control).locator("kbd");
  await expect(cap).toBeVisible();
  // Enter and the arrows show a sign, which has no text.
  const keys = await control.getAttribute("aria-keyshortcuts");
  const name = (await cap.textContent()) || keys!.split(" ")[0];
  await control.page().keyboard.press(name);
}

async function answerWithKeys(page: Page): Promise<Question> {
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

  const explanation = page.getByRole("heading", { name: "Explanation" });
  const sources = page.getByText("Learn more:");
  const seen = new Set<string>();
  for (let number = 1; number <= QUESTIONS.length; number++) {
    await expect(
      page.getByRole("heading", { name: `Question ${number} of 10` }),
    ).toBeVisible();
    const question = await questionOnScreen(page);
    seen.add(question.prompt);
    await expect(explanation).toHaveCount(0);

    await answer(page, question);

    await expect(page.getByRole("status")).toHaveText(
      question.wrong ? "Incorrect" : "Correct",
    );
    await expect(explanation).toBeVisible();
    await expect(sources).toBeHidden(); // Closed again after each answer.
    await explanation.click();
    await expect(sources).toBeVisible();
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

  // Below the score, the visitor can open the results of each topic, nested as in the course.
  const topics = page.locator(".topic-results > li > details > summary");
  const reviewed = page.getByRole("article");
  await expect(topics).toHaveCount(0);
  await page.getByText("Review Results").click();
  await expect(topics).toHaveText([
    "Placeholder Course A 7 of 8",
    "Module 1 5 of 6",
    "Topic One 1 of 2",
    "Topic Two 4 of 4",
    "Subtopic Alpha 2 of 2",
    "Subtopic Beta 2 of 2",
    "Module 2 2 of 2",
    "Topic Three 2 of 2",
    "Placeholder Course B 1 of 2",
    "Module 1 1 of 2",
    "Topic Four 1 of 2",
  ]);

  // Every question is there to skim, until the visitor closes a topic, or all of them.
  const inTopicOne = page
    .getByRole("listitem")
    .filter({ hasText: /^Topic One/ })
    .getByRole("article");
  await expect(reviewed).toHaveCount(10);
  await expect(inTopicOne).toHaveCount(2);
  await expect(inTopicOne.first()).toBeVisible();
  await topics.filter({ hasText: "Topic One" }).click();
  await expect(inTopicOne.first()).toBeHidden();
  await expect(reviewed.last()).toBeVisible();
  await page.getByRole("button", { name: "Collapse all" }).click();
  await expect(reviewed.last()).toBeHidden();
  await expect(topics.last()).toBeVisible();
  await page.getByRole("button", { name: "Expand all" }).click();
  await expect(inTopicOne.first()).toBeVisible();

  // Or only the wrong ones. Each question opens by itself, to show its choices.
  await page
    .getByRole("checkbox", { name: "Only show the ones I got wrong" })
    .click();
  await expect(reviewed).toHaveCount(2);
  const [first, last] = await reviewed.all();
  await expect(first).toContainText(/^Question \d+: Incorrect/);
  await expect(first.getByText("Correct answer you missed")).toBeHidden();
  await last.getByRole("heading").click();
  await expect(last.getByText("Correct answer you missed")).toBeVisible();
  await expect(first.getByText("Correct answer you missed")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Back to question 10" }),
  ).toBeInViewport(WHOLE);

  // Another line opens to say why, and where to read more. That opens in a new tab, and the results stay.
  const why = last.getByText("The sun's surface has more than 5,000 °C.");
  await expect(why).toBeHidden();
  await explanation.click();
  await expect(why).toBeInViewport({ ratio: 1 });
  await page
    .context()
    .route("https://example.com/**", (route) => route.fulfill());
  const newTab = page.waitForEvent("popup");
  await last.getByRole("link", { name: "The sun" }).click();
  await expect(await newTab).toHaveURL("https://example.com/sun");
  await expect(why).toBeVisible();
});

test("a visitor takes the whole quiz with the keyboard alone", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("10 questions");
  await expect(page.getByRole("dialog")).toBeVisible();

  const button = (name: string) => page.getByRole("button", { name });
  const heading = (name: string) => page.getByRole("heading", { name });
  const sources = page.getByText("Learn more:");
  await pressKeyOf(button("I understand"));
  await expect(page.getByRole("dialog")).toBeHidden();
  await pressKeyOf(button("Start quiz"));

  for (let number = 1; number <= QUESTIONS.length; number++) {
    await expect(heading(`Question ${number} of 10`)).toBeVisible();
    const question = await answerWithKeys(page);
    await expect(page.getByRole("status")).toHaveText(
      question.wrong ? "Incorrect" : "Correct",
    );
    // The focus stays on the button, so that the next Enter or Space still goes on.
    await expect(sources).toBeHidden();
    await pressKeyOf(page.locator("summary", { hasText: "Explanation" }));
    await expect(sources).toBeInViewport({ ratio: 1 });
    if (number === QUESTIONS.length) {
      await pressKeyOf(button("See results"));
    } else if (number % 2 === 1) {
      await pressKeyOf(button("Next question"));
    } else {
      await page.keyboard.press("Space"); // Works too, but isn't shown.
    }
  }

  await expect(heading("Your results")).toBeVisible();
  await expect(page.getByText("Your score: 80%")).toBeVisible();
  await expect(
    page.getByText("Out of 10 total questions, you got 8 correct and 2 wrong."),
  ).toBeVisible();

  // And on to an exam.
  await pressKeyOf(page.getByRole("link", { name: "Back to the start" }));
  await pressKeyOf(page.getByRole("radio", { name: /^Exam Mode/ }));
  await pressKeyOf(button("Start quiz"));
  await expect(page.getByText("Section: Build")).toBeVisible();
  for (let number = 1; number <= QUESTIONS.length; number++) {
    await expect(heading(`Question ${number} of 10`)).toBeVisible();
    await answerWithKeys(page);
    const next = number < QUESTIONS.length ? "Next question" : "See results";
    await pressKeyOf(button(next));
  }

  // The panel is below this low window, and moves up when it opens.
  await expect(heading("Your results")).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 400 });
  await expect(heading("Review Results")).not.toBeInViewport();
  await pressKeyOf(page.locator("summary", { hasText: "Review Results" }));
  await expect(page.getByText("Topic One")).toBeInViewport({ ratio: 1 });
  await pressKeyOf(button("Collapse all"));
  await expect(page.getByRole("article").first()).toBeHidden();
  await pressKeyOf(button("Expand all"));
  await expect(page.getByRole("article").first()).toBeVisible();

  // The checkbox's key also works at the end of the list, and then shows what it has done. Two
  // questions are left after that, and they would fit in a higher window.
  const onlyWrong = page.getByRole("checkbox", { name: /^Only show/ });
  await page.getByRole("contentinfo").scrollIntoViewIfNeeded();
  await expect(onlyWrong).not.toBeInViewport();
  await pressKeyOf(onlyWrong);
  await expect(onlyWrong).toBeChecked();
  await expect(onlyWrong).toBeInViewport();

  // Tab goes from line to line, and Enter opens a question. The page moves to show its choices.
  const lastChoice = page.getByRole("article").last().locator("li").last();
  await expect(lastChoice).toBeHidden();
  await onlyWrong.focus();
  for (const line of [
    ...["Placeholder Course A", "Module 1", "Topic One", "even numbers"],
    ...["Placeholder Course B", "Module 1", "Topic Four", "The sun is cold"],
  ]) {
    await page.keyboard.press("Tab");
    await expect(page.locator("summary:focus")).toContainText(line);
  }
  await page.keyboard.press("Enter");
  await expect(lastChoice).toBeInViewport({ ratio: 1 });
});

// Only a real browser moves the focus on Tab, and picks with the arrow keys.
test("the practice options work with the keyboard alone", async ({ page }) => {
  const order = page.getByRole("group", { name: "Order" });
  await page.goto("/");
  await acceptDisclaimer(page);
  await pressKeyOf(page.getByText("Practice options"));

  // Tab goes on from what has just opened, and not from the top of the page.
  await expect(
    page.getByRole("group", { name: "Practice options" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("summary:focus")).toHaveText("Limit");
  await page.keyboard.press("Enter"); // At first, the sections are closed.
  await page.keyboard.press("Tab");
  await page.keyboard.press("3"); // A number to type, not Exam Mode or the options.
  await expect(page.getByRole("spinbutton")).toHaveValue("3");

  // On the line of a section, Enter opens and closes it, and doesn't start the quiz.
  await page.keyboard.press("Tab");
  await expect(order).toBeHidden();
  for (const open of [true, false, true]) {
    await page.keyboard.press("Enter");
    await expect(order).toBeVisible({ visible: open });
  }
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Shuffled" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: /^By topic/ })).toBeChecked();

  await pressKeyOf(page.getByRole("button", { name: "Collapse all" }));
  await expect(order).toBeHidden();
  await expect(page.getByText("Order: by topic")).toBeVisible();
  await expect(page.getByText("Limit: 3 questions")).toBeVisible();
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("heading", { name: "Question 1 of 3" }),
  ).toBeVisible();
});

// Chromium gives the focus to a button that is clicked, and gives it back when a dialog closes.
test("after a click with the mouse, the keys still do what the screen says", async ({
  page,
}) => {
  await page.goto("/");
  await acceptDisclaimer(page);
  await page.getByRole("button", { name: "Details" }).click();
  await pressKeyOf(page.getByRole("button", { name: "I understand" }));
  await expect(page.getByRole("dialog")).toBeHidden();

  const options = page.getByText("Practice options");
  const limit = page.getByText("Limit", { exact: true });
  for (const open of [true, false]) {
    await options.click();
    await expect(limit).toBeVisible({ visible: open });
  }
  await options.click();
  await page.getByRole("button", { name: "Expand all" }).click();
  for (const control of [
    page.getByText("Order", { exact: true }),
    page.getByLabel("Placeholder Course A", { exact: true }), // Its triangle.
    page.getByRole("button", { name: "Collapse all" }),
  ]) {
    await control.click();
    await expect(page.locator(":is(summary, button):focus")).toHaveCount(0);
  }

  // A click elsewhere ends typing, so the next number is a key again.
  await page.getByRole("button", { name: "Expand all" }).click();
  await page.getByRole("spinbutton").fill("30");
  await page.getByText("Order", { exact: true }).click();
  await pressKeyOf(page.getByRole("button", { name: "Collapse all" }));
  await expect(page.getByText("Limit: 30 questions")).toBeVisible();
  await pressKeyOf(page.getByRole("button", { name: "Start quiz" }));

  // An answer passes the focus on, but only shows it to a visitor who uses the keyboard.
  await expect(
    page.getByRole("heading", { name: "Question 1 of 10" }),
  ).toBeVisible();
  await answer(page, await questionOnScreen(page));
  const next = page.getByRole("button", { name: "Next question" });
  await expect(next).toBeFocused();
  await expect(next).toHaveCSS("outline-style", "none");
  await page.getByText("Explanation").click();
  await expect(page.getByText("Learn more:")).toBeVisible();
  await expect(next).toBeFocused();
});

test("a phone shows no keys, apart from the numbers of the choices and the arrows", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ ...devices["Pixel 7"], baseURL });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("10 questions");
  await expect(page.locator("kbd").first()).toBeAttached();
  await expect(page.locator("kbd").filter({ visible: true })).toHaveCount(0);

  await acceptDisclaimer(page);
  await page.getByRole("button", { name: "Start quiz" }).click();
  await expect(
    page.getByRole("heading", { name: "Question 1 of 10" }),
  ).toBeVisible();
  const question = await questionOnScreen(page);
  const choices = page.getByRole("group", { name: question.prompt });
  await expect(choices.locator("kbd").first()).toBeVisible();
  await answer(page, question);
  await expect(
    page.getByRole("button", { name: "Next question" }).locator("kbd"),
  ).toBeHidden();
  await expect(page.getByText("Explanation")).toBeVisible();
  await expect(page.locator("summary kbd")).toBeHidden();
  await expect(
    page.getByRole("button", { name: /^Back/ }).locator("kbd"),
  ).toBeVisible();
  await context.close();
});

// The unit tests have no layout, so only this one sees where the button is.
test("a phone always shows the button that goes on, without scrolling", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ ...devices["Pixel 7"], baseURL });
  const page = await context.newPage();
  await page.goto("/");
  await acceptDisclaimer(page);
  await page.getByRole("button", { name: "Start quiz" }).click();
  const heading = (number: number) =>
    page.getByRole("heading", { name: `Question ${number} of 10` });
  const verdict = page.getByRole("status");
  const missed = page.getByText("Correct answer you missed");
  const next = page.getByRole("button", { name: /^(Next|See)/ });
  const back = page.getByRole("button", { name: /^Back/ });
  const forward = page.getByRole("button", { name: /^Forward/ });
  const explanation = page.getByText("Explanation");
  const links = page.getByText("Learn more:").locator("..");

  // Even after a short question it's at the end of the window, so the page doesn't move for it. This
  // window is high enough for every question with its explanation, which opens above the button.
  await page.setViewportSize({ width: 412, height: 1200 });
  await expect(heading(1)).toBeVisible();
  const place = await heading(1).boundingBox();
  await answer(page, await questionOnScreen(page));
  await expect(next).toBeInViewport(WHOLE);
  const button = (await next.boundingBox())!;
  expect(button.y + button.height).toBeGreaterThan(1200 - 20);
  await explanation.tap();
  const { y, height } = (await links.boundingBox())!;
  expect(y + height).toBeLessThan(button.y);
  expect(await next.boundingBox()).toEqual(button);
  expect(await heading(1).boundingBox()).toEqual(place);

  // From here on, every question is taller than the window, and the row at its end takes two lines.
  await page.setViewportSize({ width: 320, height: 320 });
  // Not even a long name in an explanation makes the page wider than that.
  const expectNarrow = () =>
    expect(page.locator("html")).toHaveJSProperty("scrollWidth", 320);
  await expectNarrow();
  for (let number = 2; number <= QUESTIONS.length; number++) {
    await next.click();
    await expect(heading(number)).toBeInViewport({ ratio: 1 });
    const question = await questionOnScreen(page);
    if (question.multiple) {
      await expect(page.getByRole("button", { name: "Submit" })).toBeInViewport(
        WHOLE,
      );
    }
    await answer(page, question);
    await expect(next).toBeInViewport(WHOLE);
    await expect(back).toBeInViewport(WHOLE);
    await expectApart(back, verdict, next);
    if (question.wrong) {
      await expect(missed).toBeInViewport({ ratio: 1 });
      await expectApart(missed, verdict, next);
    }
    await explanation.tap();
    await expect(links).toBeVisible();
    await expect(next).toBeInViewport(WHOLE);
    await expectApart(explanation, verdict, next);
    await expectNarrow();
  }

  // An earlier question has both arrows.
  for (const number of [9, 8]) {
    await back.click();
    await expect(heading(number)).toBeInViewport({ ratio: 1 });
    await expect(next).toBeInViewport(WHOLE);
    await expectApart(back, forward, verdict, next);
  }
  await context.close();
});

// The unit tests have no layout, so only this one sees where the arrows are.
test("a practice quiz has a way back at the bottom left, wherever the page is scrolled to", async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 }); // Every question is taller.
  await page.goto("/");
  await acceptDisclaimer(page);
  await page.getByRole("button", { name: "Start quiz" }).click();
  const heading = (number: number) =>
    page.getByRole("heading", { name: `Question ${number} of 10` });
  const back = page.getByRole("button", { name: /^Back/ });
  const forward = page.getByRole("button", { name: /^Forward/ });

  for (const number of [1, 2, 3]) {
    await expect(heading(number)).toBeInViewport({ ratio: 1 });
    await expect(back).toBeInViewport(WHOLE);
    expect((await back.boundingBox())!.x).toBeLessThan(20);
    await answer(page, await questionOnScreen(page));

    // The page scrolls to this button, which the arrows must leave free.
    const next = page.getByRole("button", { name: "Next question" });
    await expect(async () => {
      const button = (await next.boundingBox({ timeout: 1000 }))!;
      const arrow = (await back.boundingBox({ timeout: 1000 }))!;
      expect(button.y + button.height).toBeLessThanOrEqual(arrow.y);
    }).toPass({ timeout: 5000 });

    await page.getByRole("contentinfo").scrollIntoViewIfNeeded();
    await expect(back).toBeInViewport(WHOLE);
    await next.click();
  }

  await expect(heading(4)).toBeInViewport({ ratio: 1 });
  await expect(forward).toHaveCount(0);
  await pressKeyOf(back);
  await expect(heading(3)).toBeInViewport({ ratio: 1 });
  await back.click();
  await expect(heading(2)).toBeInViewport({ ratio: 1 });
  await pressKeyOf(forward);
  await expect(heading(3)).toBeInViewport({ ratio: 1 });
  await forward.click();
  await expect(heading(4)).toBeInViewport({ ratio: 1 });
  await expect(forward).toHaveCount(0); // No further than the current question.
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
  // The whole start page fits in the window, down to the footer.
  await expect(page.getByRole("contentinfo")).toBeInViewport(WHOLE);
});

// Only an iPhone enlarges text, so this can't see it happen. It sees whether the page still forbids it.
test("no text grows when an iPhone is turned sideways", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveCSS("text-size-adjust", "100%");
});

// On a small phone with the browser's bars, where the last row would cover what opens. The unit tests have
// no layout, and no browser that refuses a number by itself.
test("the practice options stay hidden until a visitor opens them", async ({
  page,
}) => {
  await page.setViewportSize({ ...SMALL_PHONE, height: 480 });
  await page.goto("/");
  await acceptDisclaimer(page);
  const line = page.getByText("Practice options");
  const topic = page.getByRole("checkbox", { name: /^Placeholder Course A/ });
  const most = page.getByRole("spinbutton");
  const start = page.getByRole("button", { name: "Start quiz" });
  const isAboveLastRow = (option: Locator) =>
    expect(async () => {
      const [{ y, height }, button] = [
        (await option.boundingBox({ timeout: 1000 }))!,
        (await start.boundingBox({ timeout: 1000 }))!,
      ];
      expect(y + height).toBeLessThan(button.y);
    }).toPass({ timeout: 5000 });
  await expect(page.getByRole("status")).toHaveText("10 questions");
  await expect(line).toBeVisible();
  await expect(topic).toBeHidden();
  await expect(most).toBeHidden();

  // Then only the lines of its sections are there.
  const limit = page.getByText("Limit", { exact: true });
  await line.click();
  await isAboveLastRow(limit);
  await expect(topic).toBeHidden();
  await expect(most).toBeHidden();
  await page.getByText("Topics", { exact: true }).click();
  await isAboveLastRow(page.getByRole("checkbox", { name: /^Subtopic Alpha/ }));

  await limit.click();
  await isAboveLastRow(most);
  await most.fill("0");
  await limit.click();
  await line.click();
  await expect(most).toBeHidden();
  await page.keyboard.press("Enter");
  await expect(most).toBeFocused(); // Which opens what is around it, and is where the browser says why.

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

  // Its keys come before those of the modes, as on the screen.
  await page.goto("/");
  const modes = page.getByRole("group", { name: "Mode" });
  await expect(modes.locator("kbd")).toHaveText(["3", "4"]);
  await pressKeyOf(
    page.getByRole("link", {
      name: "Continue practice quiz (3 of 10)",
    }),
  );
  await expect(third).toBeVisible();
});

test("a finished quiz is in the history, with the same results, even with the API down", async ({
  page,
}) => {
  await page.goto("/");
  await acceptDisclaimer(page);
  await pressKeyOf(page.getByText("Practice options"));
  const history = page.getByRole("link", { name: "Your history" });
  await expect(history).toBeHidden();
  await page.getByText("Limit", { exact: true }).click();
  await page.getByRole("spinbutton").fill("3");
  await page.keyboard.press("Enter");
  for (const number of [1, 2, 3]) {
    await expect(
      page.getByRole("heading", { name: `Question ${number} of 3` }),
    ).toBeVisible();
    await answer(page, await questionOnScreen(page));
    await page.getByRole("button", { name: /^(Next|See)/ }).click();
  }

  // The score, and every question with its choices in the order shown, and how each was answered.
  const results = async () => {
    const score = await page.getByText(/^Out of 3 total/).innerText();
    await page.getByText("Review Results").click();
    return [score, ...(await page.getByRole("article").allTextContents())];
  };
  const before = await results();
  expect(before).toHaveLength(4);

  await pressKeyOf(page.getByRole("link", { name: "Back to the start" }));
  await pressKeyOf(history);
  await page.route("**/api/**", (route) => route.abort());
  await page.reload();
  await pressKeyOf(page.getByRole("link", { name: /^Practice quiz/ }));
  await expect(
    page.getByRole("heading", { name: "Your results" }),
  ).toBeVisible();
  await page.reload();
  expect(await results()).toEqual(before);

  await pressKeyOf(page.getByRole("link", { name: "Back to your history" }));
  await expect(page.getByRole("listitem")).toHaveCount(1);
});

test("after an exam, the questions that were wrong can be practiced until they're right, and the progress shows it", async ({
  page,
}) => {
  const options = page.getByText("Practice options");
  const missed = page.getByRole("checkbox", { name: /^Only the ones I got/ });
  const next = page.getByRole("button", { name: /^(Next|See)/ });
  const back = page.getByRole("link", { name: "Back to the start" });
  const history = page.getByRole("link", { name: "Your history" });
  const questionNumber = (number: number, total: number) =>
    expect(
      page.getByRole("heading", { name: `Question ${number} of ${total}` }),
    ).toBeVisible();

  await page.goto("/");
  await acceptDisclaimer(page);
  await pressKeyOf(page.getByRole("radio", { name: /^Exam Mode/ }));
  await page.keyboard.press("Enter");
  for (let number = 1; number <= QUESTIONS.length; number++) {
    await questionNumber(number, QUESTIONS.length);
    await answerWithKeys(page);
    await pressKeyOf(next);
  }
  await pressKeyOf(back);

  await expect(history).toBeVisible(); // The page has read the finished quizzes.
  await pressKeyOf(options);
  await expect(
    page.getByRole("group", { name: "Practice options" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(missed).toBeFocused();
  await expect(missed).toHaveAccessibleName("Only the ones I got wrong (2)");
  await page.keyboard.press("Space");
  await expect(page.getByRole("status")).toHaveText("2 questions");
  await page.keyboard.press("Enter");
  for (const number of [1, 2]) {
    await questionNumber(number, 2);
    const question = await questionOnScreen(page);
    expect(question.wrong).toBe(true);
    // One of them is right this time.
    const pick = question.multiple ? ["2", "4"] : question.pick;
    await answer(page, { ...question, pick });
    await next.click();
  }
  await expect(page.getByText("Your score: 50%")).toBeVisible();

  await pressKeyOf(back);
  await pressKeyOf(options);
  await expect(missed).toHaveAccessibleName("Only the ones I got wrong (1)");
  await expect(history).toHaveText(/^5/); // Until just now, its key was 4.
  await pressKeyOf(history);
  await expect(page.getByRole("listitem")).toHaveText([
    /The ones I got wrong.*50%/s,
    /Exam.*80%/s,
  ]);

  await pressKeyOf(back);
  await pressKeyOf(page.getByRole("link", { name: "Your progress" }));
  await page.route("**/api/**", (route) => route.abort());
  await page.reload();
  const known = page.getByRole("heading", { name: /^You kn[eo]w/ });
  await expect(known).toHaveText("You know 9 of 10 questions");
  await expect(page.getByRole("listitem")).toHaveText([
    "9 right last time",
    "1 wrong last time", // As many as on the start page.
    "0 not asked yet",
  ]);
  // The left end of the charts is before the exam, and the arrow keys go on from there.
  await page.locator(".progress-charts").click({ position: { x: 5, y: 80 } });
  await expect(known).toHaveText("You knew 0 of 10 questions");
  await page.keyboard.press("ArrowRight");
  await expect(known).toHaveText("You knew 8 of 10 questions");
  await pressKeyOf(page.getByRole("link", { name: "Exam" }));
  await expect(page.getByText("Your score: 80%")).toBeVisible();
});

test("a visitor clears the history, and only the unfinished quiz stays", async ({
  page,
}) => {
  const start = page.getByRole("button", { name: "Start quiz" });
  const history = page.getByRole("link", { name: "Your history" });
  const clear = page.getByRole("button", { name: "Clear history" });
  const dialog = page.getByRole("dialog");
  await page.goto("/");
  await acceptDisclaimer(page);
  await page.getByRole("radio", { name: /^Exam Mode/ }).check();
  await start.click();
  await expect(page.getByText("Section: Build")).toBeVisible();
  await page.goto("/");
  await page.getByText("Practice options").click();
  await page.getByText("Limit", { exact: true }).click();
  await page.getByRole("spinbutton").fill("1");
  await start.click();
  await expect(
    page.getByRole("heading", { name: "Question 1 of 1" }),
  ).toBeVisible();
  await answer(page, await questionOnScreen(page));
  await page.getByRole("button", { name: "See results" }).click();
  await pressKeyOf(page.getByRole("link", { name: "Back to the start" }));
  await pressKeyOf(history);

  // Neither Enter nor Escape clears anything.
  for (const key of ["Enter", "Escape"]) {
    await pressKeyOf(clear);
    await expect(dialog).toContainText("It has 1 quiz,");
    await page.keyboard.press(key);
    await expect(dialog).toBeHidden();
  }
  // Nor does 2, which means "Yes, clear it" while the page asks, and otherwise opens the newest quiz.
  await pressKeyOf(page.getByRole("link", { name: /^Practice quiz/ }));
  await pressKeyOf(page.getByRole("link", { name: "Back to your history" }));
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await pressKeyOf(clear);
  await pressKeyOf(dialog.getByRole("button", { name: "Yes, clear it" }));
  await expect(page.getByText("Your history is empty.")).toBeVisible();
  await expect(clear).toBeHidden();

  // Back through the pages before: the quiz in the history, the start page, and the quiz itself. All of
  // its results are gone.
  for (const text of ["This quiz isn't in your history.", "Your history is"]) {
    await page.goBack();
    await expect(page.getByText(text)).toBeVisible();
  }
  await page.goBack();
  await expect(start).toBeVisible();
  await page.goBack();
  await expect(start).toBeVisible();
  await expect(page).toHaveURL("/");
  await expect(history).toBeHidden();
  await expect(page.getByRole("link", { name: /^Continue/ })).toHaveText([
    /exam/,
  ]);

  await page.goto("/history");
  await expect(page.getByText("Your history is empty.")).toBeVisible();
});

test("a visitor deletes both unfinished quizzes, and the page moves up", async ({
  page,
}) => {
  const start = page.getByRole("button", { name: "Start quiz" });
  await page.goto("/");
  await acceptDisclaimer(page);
  await start.click();
  await expect(
    page.getByRole("heading", { name: /^Question 1/ }),
  ).toBeVisible();
  await page.goto("/");
  await page.getByRole("radio", { name: /^Exam Mode/ }).check();
  await start.click();
  await expect(page.getByText("Section: Build")).toBeVisible();
  await page.goto("/");

  const links = page.getByRole("link", { name: /^Continue/ });
  const modes = page.getByRole("group", { name: "Mode" });
  const top = async () => (await modes.boundingBox())!.y;
  await expect(links).toHaveText([/exam/, /practice quiz/]);
  await expect(modes.locator("kbd")).toHaveText(["5", "6"]);
  const withBoth = await top();

  // With the mouse. Neither Enter nor Escape deletes anything, and the button doesn't keep the focus,
  // or the next Enter would press it again.
  const dialog = page.getByRole("dialog");
  const deleteExam = page.getByRole("button", { name: "Delete the exam" });
  for (const key of ["Enter", "Escape"]) {
    await deleteExam.click();
    await expect(dialog).toContainText("The exam is at question 1 of 10.");
    await page.keyboard.press(key);
    await expect(dialog).toBeHidden();
    await expect(deleteExam).not.toBeFocused();
  }
  await expect(links).toHaveCount(2);
  await deleteExam.click();
  await dialog.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(links).toHaveText([/practice quiz/]);
  await expect(modes.locator("kbd")).toHaveText(["3", "4"]);
  const withOne = await top();
  expect(withOne).toBeLessThan(withBoth);

  // With the keys that the screen shows.
  await pressKeyOf(
    page.getByRole("button", { name: "Delete the practice quiz" }),
  );
  await pressKeyOf(dialog.getByRole("button", { name: "Yes, delete it" }));
  await expect(links).toHaveCount(0);
  expect(await top()).toBeLessThan(withOne);

  // They stay deleted. This looks in a second tab, because the first one may still be saving that, and
  // a reload would stop it. The keys: the two modes, the practice options, and Enter, which is an icon.
  const secondTab = await page.context().newPage();
  await expect(async () => {
    await secondTab.goto("/");
    await expect(
      secondTab.locator("form kbd").filter({ visible: true }),
    ).toHaveText(["1", "2", "3", ""], { timeout: 2000 });
  }).toPass({ timeout: 10_000 });
});
