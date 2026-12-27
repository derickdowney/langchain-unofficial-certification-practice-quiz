import { expect, test } from "@playwright/test";
import { acceptDisclaimer, answer, questionOnScreen } from "./helpers.ts";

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
    question.right ? "Incorrect" : "Correct",
  );

  await page.goto("/");
  await page
    .getByRole("link", { name: "Continue practice quiz (3 of 10)" })
    .click();
  await expect(third).toBeVisible();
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
  await page.getByRole("checkbox", { name: /^Nightmare Mode/ }).check();
  await start.click();
  await expect(
    page.getByRole("heading", { name: "Question 1 of 10" }),
  ).toBeVisible();
  await page.goto("/");

  const links = page.getByRole("link", { name: /^Continue/ });
  const modes = page.getByRole("group", { name: "Mode" });
  const top = async () => (await modes.boundingBox())!.y;
  await expect(links).toHaveText([/exam/, /practice quiz/]);
  await expect(modes).toBeVisible();
  const withBoth = await top();

  // Neither Enter nor Escape deletes anything, and the button doesn't keep the focus, or the next Enter
  // would press it again.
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
  const withOne = await top();
  expect(withOne).toBeLessThan(withBoth);
  await page.getByRole("button", { name: "Delete the practice quiz" }).click();
  await dialog.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(links).toHaveCount(0);
  expect(await top()).toBeLessThan(withOne);

  // They stay deleted. This looks in a second tab, because the first one may still be saving that, and
  // a reload would stop it. The links would be there by the time the button is.
  const secondTab = await page.context().newPage();
  await expect(async () => {
    await secondTab.goto("/");
    await expect(
      secondTab.getByRole("button", { name: "Start quiz" }),
    ).toBeVisible({ timeout: 2000 });
    expect(
      await secondTab.getByRole("link", { name: /^Continue/ }).count(),
    ).toBe(0);
  }).toPass({ timeout: 10_000 });
});
