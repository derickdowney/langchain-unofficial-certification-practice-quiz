import { expect, test } from "@playwright/test";
import {
  pressTab,
  acceptDisclaimer,
  answer,
  answerWithKeys,
  chooseWholeExam,
  feedbackLink,
  pressKeyOf,
  QUESTIONS,
  questionOnScreen,
} from "./helpers.ts";

test("a visitor takes a whole quiz and a whole exam with the keyboard alone", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("10 questions");
  await expect(page.getByRole("dialog")).toBeVisible();

  const button = (name: string) => page.getByRole("button", { name });
  const heading = (name: string) => page.getByRole("heading", { name });
  const sources = page.getByText("Learn more:");
  await page.keyboard.press("Enter"); // "I understand" has the focus.
  await expect(page.getByRole("dialog")).toBeHidden();
  await pressKeyOf(button("Start quiz"));

  for (let number = 1; number <= QUESTIONS.length; number++) {
    await expect(heading(`Question ${number} of 10`)).toBeVisible();
    const question = await answerWithKeys(page);
    await expect(page.getByRole("status")).toHaveText(
      question.right ? "Incorrect" : "Correct",
    );
    // The focus stays on the button, so that the next Enter or Space still goes on.
    await expect(sources).toBeHidden();
    await pressKeyOf(page.locator("summary", { hasText: "Explanation" }));
    await expect(sources).toBeInViewport({ ratio: 1 });
    if (number === QUESTIONS.length) {
      await pressKeyOf(button("See results"));
    } else if (number % 3 === 1) {
      await pressKeyOf(button("Next question"));
    } else if (number % 3 === 2) {
      await pressKeyOf(button(`Forward to question ${number + 1}`));
    } else {
      await page.keyboard.press("Space"); // Works too, but isn't shown.
    }
  }

  await expect(heading("Your results")).toBeVisible();
  await expect(page.getByText("Your score: 80%")).toBeVisible();
  await expect(
    page.getByText("Out of 10 total questions, you got 8 correct and 2 wrong."),
  ).toBeVisible();

  // And on to an exam. The start page has only one key.
  await page.getByRole("link", { name: "Back to the start" }).click();
  await chooseWholeExam(page);
  await expect(page.locator("kbd")).toHaveCount(1);
  await pressKeyOf(button("Start quiz"));
  for (let number = 1; number <= QUESTIONS.length; number++) {
    await expect(heading(`Question ${number} of 10`)).toBeVisible();
    await answerWithKeys(page);
    const next = number < QUESTIONS.length ? "Next question" : "See results";
    await pressKeyOf(button(next));
  }

  // The results have no keys, so there it's Tab, Enter and Space, as on any page. The panel is below this
  // low window, and moves up when it opens.
  await expect(heading("Your results")).toBeFocused();
  await expect(page.locator("kbd")).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 400 });
  await expect(heading("Review Results")).not.toBeInViewport();
  for (let stop = 1; stop <= 2; stop++) await pressTab(page);
  await page.keyboard.press("Enter");
  await expect(
    page.locator("summary", { hasText: "Topic One" }),
  ).toBeInViewport({ ratio: 1 });
  await pressTab(page);
  await expect(button("Collapse all")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("article").first()).toBeHidden();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("article").first()).toBeVisible();
  await pressTab(page);
  await page.keyboard.press("Space");
  await expect(
    page.getByRole("checkbox", { name: /^Only show/ }),
  ).toBeChecked();

  // Tab goes from line to line, and Enter opens a question. The page moves to show its choices.
  const lastChoice = page.getByRole("article").last().locator("li").last();
  await expect(lastChoice).toBeHidden();
  for (const line of [
    ...["Placeholder Course A", "Module 1", "Topic One", "even numbers"],
    ...["Placeholder Course B", "Module 1", "Topic Four", "The sun is cold"],
  ]) {
    await pressTab(page);
    await expect(page.locator("summary:focus")).toContainText(line);
  }
  await page.keyboard.press("Enter");
  await expect(lastChoice).toBeInViewport({ ratio: 1 });
});

// Only a real browser moves the focus on Tab, and picks with the arrow keys.
test("once the practice options are open, Tab and Enter are enough for them", async ({
  page,
}) => {
  const order = page.getByRole("group", { name: "Order" });
  await page.goto("/");
  await acceptDisclaimer(page);
  await page.getByText("Practice options").click();

  // Tab goes on from what has just opened, and not from the top of the page.
  await expect(
    page.getByRole("group", { name: "Practice options" }),
  ).toBeFocused();
  await pressTab(page);
  await expect(page.locator("summary:focus")).toHaveText("Limit");
  await page.keyboard.press("Enter"); // At first, the sections are closed.
  await pressTab(page);
  await page.keyboard.press("3");
  await expect(page.getByRole("spinbutton")).toHaveValue("3");

  // On the line of a section, Enter opens and closes it, and doesn't start the quiz.
  await pressTab(page);
  await expect(order).toBeHidden();
  for (const open of [true, false, true]) {
    await page.keyboard.press("Enter");
    await expect(order).toBeVisible({ visible: open });
  }
  await pressTab(page);
  await expect(page.getByRole("radio", { name: "Shuffled" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: /^By topic/ })).toBeChecked();

  await page.getByRole("button", { name: "Collapse all" }).click();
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
  await page.keyboard.press("Enter"); // "I understand" has the focus.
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

  // A click elsewhere ends typing.
  await page.getByRole("button", { name: "Expand all" }).click();
  await page.getByRole("spinbutton").fill("30");
  await page.getByText("Order", { exact: true }).click();
  await page.keyboard.press("5");
  await page.getByRole("button", { name: "Collapse all" }).click();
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

  // The link to the form for feedback opens a new tab. Back in the quiz, Enter still goes on.
  await page
    .context()
    .route("https://github.com/**", (route) => route.fulfill());
  const newTab = page.waitForEvent("popup");
  await feedbackLink(page).click();
  await expect(await newTab).toHaveURL(
    /\/issues\/new\?template=question\.yml&title=.+&question_id=placeholder-[\w-]+$/,
  );
  await page.bringToFront();
  await pressKeyOf(next);
  await expect(
    page.getByRole("heading", { name: "Question 2 of 10" }),
  ).toBeVisible();
});
