import { expect, test } from "@playwright/test";
import {
  acceptDisclaimer,
  answer,
  answerWithKeys,
  chooseWholeExam,
  pressKeyOf,
  QUESTIONS,
  questionOnScreen,
} from "./helpers.ts";

test("a finished quiz is in the history, with the same results, even with the API down", async ({
  page,
}) => {
  await page.goto("/");
  await acceptDisclaimer(page);
  await page.getByText("Practice options").click();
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

  await page.getByRole("link", { name: "Back to the start" }).click();
  await history.click();
  await page.route("**/api/**", (route) => route.abort());
  await page.reload();
  await page.getByRole("link", { name: /^Practice quiz/ }).click();
  await expect(
    page.getByRole("heading", { name: "Your results" }),
  ).toBeVisible();
  await page.reload();
  expect(await results()).toEqual(before);

  await page.getByRole("link", { name: "Back to your history" }).click();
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
  await chooseWholeExam(page);
  await page.keyboard.press("Enter");
  for (let number = 1; number <= QUESTIONS.length; number++) {
    await questionNumber(number, QUESTIONS.length);
    await answerWithKeys(page);
    await pressKeyOf(next);
  }
  await back.click();

  await expect(history).toBeVisible(); // The page has read the finished quizzes.
  // After an exam, the start page still has Exam Mode chosen.
  await page.getByRole("radio", { name: /^Practice Mode/ }).check();
  await options.click();
  await expect(missed).toHaveAccessibleName("Only the ones I got wrong (2)");
  await missed.check();
  await expect(page.getByRole("status")).toHaveText("2 questions");
  await page.keyboard.press("Enter");
  for (const number of [1, 2]) {
    await questionNumber(number, 2);
    const question = await questionOnScreen(page);
    expect(question.right).toBeDefined();
    // One of them is right this time.
    const pick = question.multiple ? ["2", "4"] : question.pick;
    await answer(page, { ...question, pick });
    await next.click();
  }
  await expect(page.getByText("Your score: 50%")).toBeVisible();

  await back.click();
  await options.click();
  await expect(missed).toHaveAccessibleName("Only the ones I got wrong (1)");
  await history.click();
  await expect(page.getByRole("listitem")).toHaveText([
    /The ones I got wrong.*50%/s,
    /Exam: all topics.*80%/s,
  ]);

  await back.click();
  await page.getByRole("link", { name: "Your progress" }).click();
  await page.route("**/api/**", (route) => route.abort());
  await page.reload();
  const known = page.getByRole("heading", { name: /^You kn[eo]w/ });
  await expect(known).toHaveText("You know 9 of 10 questions");
  await expect(page.locator(".progress-numbers > li")).toHaveText([
    "9 right last time",
    "1 wrong last time", // As many as on the start page.
    "0 not asked yet",
  ]);
  // The left end of the charts is before the exam, and the arrow keys go on from there.
  await page.locator(".progress-charts").click({ position: { x: 5, y: 80 } });
  await expect(known).toHaveText("You knew 0 of 10 questions");
  await page.keyboard.press("ArrowRight");
  await expect(known).toHaveText("You knew 8 of 10 questions");
  await page.getByRole("link", { name: "Exam: all topics" }).click();
  await expect(page.getByText("Your score: 80%")).toBeVisible();

  // The question that was right the second time has improved. Each of its answers leads to its quiz.
  await page.goBack();
  const improved = page.getByRole("radio", { name: "Improved (1)" });
  await improved.check();
  const question = page.locator(".question-progress > li");
  await expect(question).toHaveCount(1);
  await expect(question.getByRole("img")).toHaveAccessibleName("wrong, right");
  await question.locator("summary").click();
  const quizzes = question.getByRole("link");
  await expect(quizzes).toHaveText([
    /The ones I got wrong$/,
    "Exam: all topics",
  ]);
  await quizzes.first().click();
  await expect(page.getByText("Your score: 50%")).toBeVisible();
  // The Back button finds the question still open.
  await page.goBack();
  await expect(improved).toBeChecked();
  await quizzes.last().click();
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
  await chooseWholeExam(page);
  await start.click();
  await expect(
    page.getByRole("heading", { name: "Question 1 of 10" }),
  ).toBeVisible();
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
  await page.getByRole("link", { name: "Back to the start" }).click();
  await history.click();

  // Neither Enter nor Escape clears anything.
  for (const key of ["Enter", "Escape"]) {
    await clear.click();
    await expect(dialog).toContainText("It has 1 quiz,");
    await page.keyboard.press(key);
    await expect(dialog).toBeHidden();
  }
  await page.getByRole("link", { name: /^Practice quiz/ }).click();
  await page.getByRole("link", { name: "Back to your history" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await clear.click();
  await dialog.getByRole("button", { name: "Yes, clear it" }).click();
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
