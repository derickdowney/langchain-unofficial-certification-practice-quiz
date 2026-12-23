import { expect, test } from "@playwright/test";
import { acceptDisclaimer, answer, questionOnScreen } from "./helpers.ts";

test("a visitor practices only the topics and tags they choose", async ({
  page,
}) => {
  const options = page.getByText("Practice options");
  const option = (name: string) => page.getByRole("checkbox", { name });
  const count = page.getByRole("status");
  const start = page.getByRole("button", { name: "Start quiz" });
  const question = (name: string) =>
    expect(page.getByRole("heading", { name })).toBeVisible();

  await page.goto("/");
  await acceptDisclaimer(page);
  await options.click();
  await expect(count).toHaveText("10 questions");

  // The triangle of a topic hides its subtopics and ticks nothing. A tick counts for them all the same.
  const triangle = page.getByLabel("Topic Two", { exact: true });
  await triangle.click();
  await expect(option("Subtopic Alpha (2)")).toBeHidden();
  await expect(count).toHaveText("10 questions");
  await option("Topic Two (4)").check();
  await expect(option("Subtopic Alpha (2)")).toBeHidden();
  await expect(count).toHaveText("4 questions");
  await triangle.click();
  await expect(option("Subtopic Alpha (2)")).toBeVisible();
  await option("Topic Two (4)").uncheck();

  // No question in this topic has this tag.
  await option("Topic Four (2)").check();
  await expect(count).toHaveText("2 questions");
  await option("placeholder-code (2)").check();
  await expect(count).toHaveText("No question matches");
  await expect(start).toBeDisabled();
  await option("Topic Four (2)").uncheck();
  await option("placeholder-code (2)").uncheck();

  // A topic brings its subtopics.
  await option("Topic Two (4)").check();
  await expect(option("Subtopic Alpha (2)")).toBeChecked();
  await expect(option("Subtopic Beta (2)")).toBeChecked();
  await expect(count).toHaveText("4 questions");
  await start.click();
  const asked = new Set<string>();
  for (const number of [1, 2, 3, 4]) {
    await question(`Question ${number} of 4`);
    const onScreen = await questionOnScreen(page);
    asked.add(onScreen.prompt);
    await answer(page, onScreen);
    await page.getByRole("button", { name: /^(Next|See)/ }).click();
  }
  expect(asked).toEqual(
    new Set([
      "What does this print?",
      "Water is wet.",
      "Which of these creates a Python dictionary?",
      "Which of these is NOT a fruit?",
    ]),
  );

  // With a tag as well, only one of them is left.
  await page.getByRole("link", { name: "Back to the start" }).click();
  await options.click();
  await option("Topic Two (4)").check();
  await option("placeholder-numbers (4)").check();
  await expect(count).toHaveText("1 question");
  await start.click();
  await question("Question 1 of 1");
  await expect(page.getByText("What does this print?")).toBeVisible();
});
