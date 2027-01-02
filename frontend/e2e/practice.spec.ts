import { expect, test, type Locator } from "@playwright/test";
import {
  SMALL_PHONE,
  acceptDisclaimer,
  answer,
  expectApart,
  questionOnScreen,
} from "./helpers.ts";

test("a visitor practices only the topics and tags they choose", async ({
  page,
}) => {
  const options = page.getByText("Practice options");
  const expandAll = page.getByRole("button", { name: "Expand all" });
  const option = (name: string) => page.getByRole("checkbox", { name });
  const count = page.getByRole("status");
  const start = page.getByRole("button", { name: "Start quiz" });
  const question = (name: string) =>
    expect(page.getByRole("heading", { name })).toBeVisible();

  await page.goto("/");
  await acceptDisclaimer(page);
  await options.click();
  await expandAll.click();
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
  await expandAll.click();
  await option("Topic Two (4)").check();
  await option("placeholder-numbers (4)").check();
  await expect(count).toHaveText("1 question");
  await start.click();
  await question("Question 1 of 1");
  await expect(page.getByText("What does this print?")).toBeVisible();

  // In this low window, the line of its explanation would be behind the arrow, and would open below the
  // window. So the page moves each time, just far enough.
  await page.setViewportSize({ width: 1280, height: 600 });
  await answer(page, await questionOnScreen(page));
  const back = page.getByRole("button", { name: /^Back/ });
  const explanation = page.locator("summary", { hasText: "Explanation" });
  const sources = page.getByText("Learn more:");
  const visible = [
    page.getByText("Your answer: correct"),
    page.getByRole("button", { name: "See results" }),
    explanation,
  ];
  for (const part of visible) {
    await expect(part).toBeInViewport({ ratio: 1 });
  }
  await expectApart(explanation, back);
  await explanation.click();
  for (const part of [...visible, sources]) {
    await expect(part).toBeInViewport({ ratio: 1 });
  }
  await expectApart(sources, back);
  await expect(page.getByRole("link", { name: /^Python: / })).toHaveText([
    "Python: print",
    "Python: numbers",
  ]);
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
  const limit = page.getByText(/^Limit:/);
  await line.click();
  await isAboveLastRow(limit);
  await expect(topic).toBeHidden();
  await expect(most).toBeHidden();
  await page.getByText(/^Topics:/).click();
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

// Their line sums up every choice, and a longer text would need more room. Only a real browser has lines.
test("on a phone, no practice option moves the ones below it", async ({
  page,
}) => {
  // Here, the text at first needs one line, and the one at the end would need two.
  await page.setViewportSize({ width: 393, height: 660 });
  await page.goto("/");
  await acceptDisclaimer(page);
  const line = page.getByText("Practice options");
  await expect(line).toHaveText(
    "Practice options: no limit, shuffled, all tags, all topics",
  );
  await line.click();
  await page.getByRole("button", { name: "Expand all" }).click();
  const lastSection = page.getByText(/^Topics:/);
  const heightAbove = async () =>
    (await lastSection.boundingBox())!.y - (await line.boundingBox())!.y;
  const before = await heightAbove();

  await page.getByRole("spinbutton").fill("3");
  await page.getByRole("radio", { name: /^By topic/ }).check();
  await page.getByRole("checkbox", { name: /^placeholder-numbers/ }).check();
  await page.getByRole("checkbox", { name: /^Topic Three/ }).check();
  await expect(line).toHaveText(
    "Practice options: at most 3, by topic, placeholder-numbers, Topic Three",
  );
  expect(await heightAbove()).toBeCloseTo(before);
});
