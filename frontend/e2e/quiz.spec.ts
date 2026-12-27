import { expect, test } from "@playwright/test";
import {
  WHOLE,
  acceptDisclaimer,
  answer,
  pressKeyOf,
  QUESTIONS,
  questionOnScreen,
} from "./helpers.ts";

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
      question.right ? "Incorrect" : "Correct",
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
    await expect(back.getByText("Back")).toBeVisible();
    expect((await back.boundingBox())!.x).toBeLessThan(20);
    await expect(forward).toBeDisabled();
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
    await (number === 2 ? forward : next).click();
  }

  await expect(heading(4)).toBeInViewport({ ratio: 1 });
  await expect(forward).toBeDisabled();
  await pressKeyOf(back);
  await expect(heading(3)).toBeInViewport({ ratio: 1 });
  await back.click();
  await expect(heading(2)).toBeInViewport({ ratio: 1 });
  await pressKeyOf(forward);
  await expect(heading(3)).toBeInViewport({ ratio: 1 });
  await forward.click();
  await expect(heading(4)).toBeInViewport({ ratio: 1 });
  await expect(forward).toBeDisabled(); // This question has no answer yet.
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
