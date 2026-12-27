import { expect, test } from "@playwright/test";
import {
  pressTab,
  acceptDisclaimer,
  answer,
  chooseWholeExam,
  openExamTopics,
  pressKeyOf,
  QUESTIONS,
  questionOnScreen,
} from "./helpers.ts";

test("a visitor takes an exam of every topic, sees the score of each, and finds it in the history", async ({
  page,
}) => {
  await page.goto("/");
  await acceptDisclaimer(page);
  await chooseWholeExam(page);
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
    await expect(
      page.getByRole("main").getByText(/correct|explanation|learn/i),
    ).toHaveCount(0);
    await page.getByRole("button", { name: /^(Next|See)/ }).click();
  }
  expect(asked.size).toBe(QUESTIONS.length);

  const score = page.getByRole("table", { name: "Score per Topic" });
  const reviewed = page.getByRole("article");
  const results = async () => {
    await expect(page.getByText("Your score: 80%")).toBeVisible();
    await expect(score.getByRole("row")).toHaveText(
      [
        "Topic One 1 of 2 ✗ 50%",
        "Subtopic Alpha 2 of 2",
        "Subtopic Beta 2 of 2",
        "Topic Three 2 of 2",
        "Topic Four 1 of 2 ✗ 50%",
      ],
      { useInnerText: true }, // With spaces between the cells.
    );
    await expect(score.getByRole("img", { name: "gold star" })).toHaveCount(3);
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
    .getByRole("link", { name: /^Exam: all topics 80% .+ 8 of 10$/ })
    .click();
  expect(await results()).toEqual(before);
});

// Only a real browser moves the focus on Tab.
test("an exam of two topics gives each its mark, and Tab leads to the topics", async ({
  page,
}) => {
  const status = page.getByRole("status");
  const line = page.getByText("Exam topics");
  const topic = (name: string) =>
    page.getByRole("checkbox", { name: new RegExp(`^${name}`) });
  await page.goto("/");
  await acceptDisclaimer(page);
  await page.getByRole("radio", { name: /^Exam Mode/ }).check();
  await expect(line).toBeVisible();
  await expect(topic("Placeholder Course A")).toBeHidden();
  await expect(status).toHaveText("Choose a topic");
  await page.keyboard.press("Enter"); // Not without a topic.
  await expect(status).toBeVisible();

  // From its line, Tab stops at the checkbox and the triangle of each topic on the way.
  await line.focus();
  await page.keyboard.press("Enter");
  for (const [name, stops] of [
    ["Placeholder Course A", 1],
    ["Topic One", 4],
    ["Topic Three", 7], // The only topic in its module.
  ] as const) {
    for (let stop = 1; stop <= stops; stop++) await pressTab(page);
    await expect(topic(name)).toBeFocused();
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

  await expect(
    page.getByRole("table", { name: "Score per Topic" }).getByRole("row"),
  ).toHaveText(["Topic One 1 of 2 ✗ 50%", "Topic Three 2 of 2"], {
    useInnerText: true,
  });

  await page.getByRole("link", { name: "Back to the start" }).click();
  await expect(status).toHaveText("Choose a topic");
  await expect(topic("Topic One")).toBeHidden();
  await line.click();
  await expect(page.getByText("2 of 11")).toBeVisible();
  await expect(topic("Topic One")).toHaveAccessibleName(
    "Topic One (2) not passed, 50%",
  );
  await expect(topic("Topic Three")).toHaveAccessibleName(
    "Topic Three (2) gold star",
  );
  await expect(topic("Module 2")).toHaveAccessibleName(
    "Module 2 (2) gold star", // It has no other topic.
  );
  await expect(topic("Placeholder Course A")).toHaveAccessibleName(
    "Placeholder Course A (8)",
  );
  await expect(topic("Topic Four")).toHaveAccessibleName("Topic Four (2)");
  await pressTab(page); // Right to the first topic, because nothing had the focus.
  for (const key of ["Space", "Enter"]) await page.keyboard.press(key);
  await expect(
    page.getByRole("heading", { name: "Question 1 of 8" }),
  ).toBeVisible();

  await page.goto("/history");
  await expect(page.getByRole("listitem")).toHaveText(
    /Exam: Topic One, Topic Three.*75%.*3 of 4/s,
  );
});

test("a perfect exam of every topic wins every gold star, and with them the minigame", async ({
  page,
}) => {
  const examMode = page.getByRole("radio", { name: /^Exam Mode/ });
  const minigame = page.getByRole("checkbox", { name: "Minigame" });
  const back = page.getByRole("link", { name: "Back to the start" });
  await page.goto("/");
  await acceptDisclaimer(page);
  await chooseWholeExam(page);
  await expect(minigame).toHaveCount(0);
  await page.keyboard.press("Enter");
  for (let number = 1; number <= QUESTIONS.length; number++) {
    await expect(
      page.getByRole("heading", { name: `Question ${number} of 10` }),
    ).toBeVisible();
    const question = await questionOnScreen(page);
    await answer(page, { ...question, pick: question.right ?? question.pick });
    await page.getByRole("button", { name: /^(Next|See)/ }).click();
  }
  await expect(page.getByText("Your score: 100%")).toBeVisible();
  await expect(page.getByText("There's now a minigame")).toBeVisible();

  await back.click();
  await openExamTopics(page);
  await expect(page.getByText("11 of 11")).toBeVisible();
  await minigame.check();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Jump over the wrong answers" }),
  ).toBeFocused();

  // The first jump starts the game. Without another one, it soon ends by itself.
  await pressKeyOf(page.getByRole("button", { name: "Jump" }));
  await expect(page.getByRole("status")).toHaveText("Your score: 0");
  await expect(page.getByRole("button", { name: "Play again" })).toBeVisible();
  await back.click();
  await expect(examMode).toBeChecked();
  await openExamTopics(page);
  await expect(minigame).not.toBeChecked();
});
