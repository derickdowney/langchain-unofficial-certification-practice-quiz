import { expect, test } from "@playwright/test";
import {
  acceptDisclaimer,
  answer,
  QUESTIONS,
  questionOnScreen,
} from "./helpers.ts";

test("a visitor takes an exam, sees the score of each section, and finds it in the history", async ({
  page,
}) => {
  await page.goto("/");
  await acceptDisclaimer(page);
  await page.getByRole("radio", { name: /^Exam Mode/ }).check();
  await expect(page.getByRole("status")).toHaveText("10 questions");
  await page.getByRole("button", { name: "Start quiz" }).click();

  const asked = new Set<string>();
  const sections: string[] = [];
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
    const section = await page.getByText(/^Section: /).textContent();
    sections.push(section!.replace("Section: ", ""));

    // It shows what the visitor picked, and not whether that was right, or why.
    await answer(page, question);
    await expect(choices.getByText("Your answer", { exact: true })).toHaveCount(
      question.pick.length,
    );
    await expect(page.getByText(/correct|explanation|learn/i)).toHaveCount(0);
    await page.getByRole("button", { name: /^(Next|See)/ }).click();
  }
  expect(asked.size).toBe(QUESTIONS.length);
  expect(sections.join(" ")).toBe(
    "Build Build Build Test Test Deploy Deploy Deploy Monitor Monitor",
  );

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
  await page.getByRole("link", { name: /^Exam 80% .+ 8 of 10$/ }).click();
  expect(await results()).toEqual(before);
});
