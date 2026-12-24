import { expect, test } from "@playwright/test";
import {
  acceptDisclaimer,
  answer,
  pressKeyOf,
  QUESTIONS,
  questionOnScreen,
} from "./helpers.ts";

test("a visitor takes Nightmare Mode, sees the score of each section, and finds it in the history", async ({
  page,
}) => {
  await page.goto("/");
  await acceptDisclaimer(page);
  await page.getByRole("radio", { name: /^Exam Mode/ }).check();
  await page.getByRole("checkbox", { name: /^Nightmare Mode/ }).check();
  await expect(page.getByRole("status")).toHaveText("10 questions");
  await page.getByRole("button", { name: "Start quiz" }).click();

  const asked = new Set<string>();
  for (let number = 1; number <= QUESTIONS.length; number++) {
    const heading = page.getByRole("heading", {
      name: `Question ${number} of 10`,
    });
    await expect(heading).toBeVisible();
    const question = await questionOnScreen(page);
    const choices = page.getByRole("group", { name: question.prompt });
    if (number === 6) {
      // Not as soon as the heading is there: the browser may still be saving the step before.
      const order = (await choices.textContent())!;
      await page.reload();
      await expect(heading).toBeVisible();
      await expect(choices).toHaveText(order);
    }
    asked.add(question.prompt);

    // It shows what the visitor picked, and not whether that was right, or why.
    await answer(page, question);
    await expect(choices.getByText("Your answer", { exact: true })).toHaveCount(
      question.pick.length,
    );
    await expect(page.getByText(/correct|explanation|learn/i)).toHaveCount(0);
    await page.getByRole("button", { name: /^(Next|See)/ }).click();
  }
  expect(asked.size).toBe(QUESTIONS.length);

  const score = page.getByRole("table", { name: "Score per Section" });
  const reviewed = page.getByRole("article");
  const results = async () => {
    await expect(page.getByText("Your score: 80%")).toBeVisible();
    await expect(score.getByRole("rowheader")).toHaveText([
      "Build",
      "Test",
      "Deploy",
      "Monitor",
    ]);
    await expect(score.getByRole("cell")).toHaveText([
      "3 of 3 (100%)",
      "1 of 2 (50%)",
      "2 of 3 (66%)",
      "2 of 2 (100%)",
    ]);
    await page.getByText("Review Results").click();
    await expect(reviewed).toHaveCount(QUESTIONS.length);
    return reviewed.allTextContents();
  };
  const before = await results();
  await page.getByRole("checkbox", { name: /^Only show the ones/ }).check();
  await expect(reviewed).toHaveCount(2);
  await reviewed.last().getByText("The sun is cold.").click();
  await reviewed.last().getByText("Explanation").click();
  await expect(page.getByText("more than 5,000 °C")).toBeVisible();

  await page.getByRole("link", { name: "Back to the start" }).click();
  await page.getByRole("link", { name: "Your history" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await page
    .getByRole("link", { name: /^Nightmare Mode 80% .+ 8 of 10$/ })
    .click();
  expect(await results()).toEqual(before);
});

// Only a real browser moves the focus on Tab.
test("an exam of two topics, chosen with the keyboard, asks only their questions", async ({
  page,
}) => {
  const status = page.getByRole("status");
  await page.goto("/");
  await acceptDisclaimer(page);
  await pressKeyOf(page.getByRole("radio", { name: /^Exam Mode/ }));
  await expect(status).toHaveText("Choose a topic");
  await page.keyboard.press("Enter"); // Not without a topic.
  await expect(status).toBeVisible();

  // Tab begins right there, and stops at the checkbox and the triangle of each topic on the way.
  for (const [name, stops] of [
    ["Placeholder Course A", 1],
    ["Topic One", 4],
    ["Topic Three", 7], // The only topic in its module.
  ] as const) {
    for (let stop = 1; stop <= stops; stop++) await page.keyboard.press("Tab");
    await expect(
      page.getByRole("checkbox", { name: new RegExp(`^${name}`) }),
    ).toBeFocused();
    if (stops > 1) await page.keyboard.press("Space");
  }
  await expect(status).toHaveText("4 questions");
  await page.keyboard.press("Enter");

  const asked: string[] = [];
  for (let number = 1; number <= 4; number++) {
    await expect(
      page.getByRole("heading", { name: `Question ${number} of 4` }),
    ).toBeVisible();
    const question = await questionOnScreen(page);
    asked.push(question.prompt);
    await answer(page, question);
    await page.getByRole("button", { name: /^(Next|See)/ }).click();
  }
  expect(asked.toSorted()).toEqual([
    "How many apples are left?",
    "Select all the even numbers.",
    "Select all the numbers greater than 10.",
    "What color is a clear daytime sky?",
  ]);

  await pressKeyOf(page.getByRole("link", { name: "Back to the start" }));
  await pressKeyOf(page.getByRole("link", { name: "Your history" }));
  await expect(page.getByRole("listitem")).toHaveText(
    /Exam: Topic One, Topic Three.*75%.*3 of 4/s,
  );
});
