import { expect, test } from "@playwright/test";
import {
  acceptDisclaimer,
  answer,
  pressKeyOf,
  QUESTIONS,
  questionOnScreen,
} from "./helpers.ts";

test("a visitor takes Nightmare Mode, sees the score of each topic, and finds it in the history", async ({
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
  await expect(
    page.getByRole("checkbox", { name: /^Nightmare Mode.* passed with 80%$/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Your history" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await page
    .getByRole("link", { name: /^Nightmare Mode 80% .+ 8 of 10$/ })
    .click();
  expect(await results()).toEqual(before);
});

// Only a real browser moves the focus on Tab.
test("with the keyboard alone, an exam of two topics gives each its mark, and leads to the next one", async ({
  page,
}) => {
  const status = page.getByRole("status");
  const topic = (name: string) =>
    page.getByRole("checkbox", { name: new RegExp(`^${name}`) });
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

  await pressKeyOf(page.getByRole("link", { name: "Back to the start" }));
  await expect(status).toHaveText("Choose a topic");
  await expect(page.getByText("1 of 5")).toBeVisible();
  await expect(topic("Topic One")).toHaveAccessibleName(
    "Topic One (2) not passed, 50%",
  );
  await expect(topic("Topic Three")).toHaveAccessibleName(
    "Topic Three (2) gold star",
  );
  await expect(topic("Topic Four")).toHaveAccessibleName("Topic Four (2)");
  await expect(topic("Nightmare Mode")).toHaveAccessibleName(
    "Nightmare Mode: every question (10)",
  );
  for (const key of ["Tab", "Space", "Enter"]) await page.keyboard.press(key);
  await expect(
    page.getByRole("heading", { name: "Question 1 of 8" }),
  ).toBeVisible();

  await page.goto("/history");
  await expect(page.getByRole("listitem")).toHaveText(
    /Exam: Topic One, Topic Three.*75%.*3 of 4/s,
  );
});

test("a perfect Nightmare Mode wins every gold star, and with them the minigame", async ({
  page,
}) => {
  const examMode = page.getByRole("radio", { name: /^Exam Mode/ });
  const nightmare = page.getByRole("checkbox", { name: /^Nightmare Mode/ });
  const minigame = page.getByRole("checkbox", { name: "Minigame" });
  const back = page.getByRole("link", { name: "Back to the start" });
  await page.goto("/");
  await acceptDisclaimer(page);
  await pressKeyOf(examMode);
  await pressKeyOf(nightmare);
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

  await pressKeyOf(back);
  await expect(page.getByText("5 of 5")).toBeVisible();
  await expect(nightmare).toHaveAccessibleName(/ gold star$/);
  await pressKeyOf(minigame);
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Jump over the wrong answers" }),
  ).toBeFocused();

  // The first jump starts the game. Without another one, it soon ends by itself.
  await pressKeyOf(page.getByRole("button", { name: "Jump" }));
  await expect(page.getByRole("status")).toHaveText("Your score: 0");
  await expect(page.getByRole("button", { name: "Play again" })).toBeVisible();
  await pressKeyOf(back);
  await expect(examMode).toBeChecked();
  await expect(minigame).not.toBeChecked();
});
