import { devices, expect, test, type Page } from "@playwright/test";
import {
  SMALL_PHONE,
  acceptDisclaimer,
  answer,
  chooseWholeExam,
  expectApart,
  questionOnScreen,
} from "./helpers.ts";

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

/** As when the visitor comes back to a tab. Playwright shows all tabs at once, so the browser never says so. */
const comeBackTo = (tab: Page) =>
  tab.evaluate(
    'document.dispatchEvent(new Event("visibilitychange", { bubbles: true }))',
  );

test("with the same quiz in two tabs, the first answer counts, and no tab stays behind", async ({
  browser,
  baseURL,
}) => {
  // A small phone has the least room for the message.
  const phone = { ...devices["Pixel 7"], viewport: SMALL_PHONE };
  const context = await browser.newContext({ ...phone, baseURL });
  const [first, second, start] = [
    await context.newPage(),
    await context.newPage(),
    await context.newPage(),
  ];
  const heading = (tab: Page, number: number) =>
    tab.getByRole("heading", { name: `Question ${number} of 10` });
  await first.goto("/");
  await acceptDisclaimer(first);
  await first.getByRole("button", { name: "Start quiz" }).click();
  await expect(heading(first, 1)).toBeVisible();
  await expect(async () => {
    await second.goto("/quiz");
    await expect(heading(second, 1)).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 10_000 });
  await start.goto("/");

  for (const number of [1, 2]) {
    await expect(heading(first, number)).toBeVisible();
    await answer(first, await questionOnScreen(first));
    await first.getByRole("button", { name: "Next question" }).click();
  }
  await expect(heading(first, 3)).toBeVisible();
  // The first tab saves in the background, so this may take more than one look.
  await expect(async () => {
    await comeBackTo(start);
    await expect(
      start.getByRole("link", { name: "Continue practice quiz (3 of 10)" }),
    ).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 10_000 });

  // The second tab knows nothing yet, as in a window next to the first one.
  await second.evaluate("window.scrollTo(0, document.body.scrollHeight)");
  await expect(heading(second, 1)).toBeAttached();
  await answer(second, await questionOnScreen(second));
  const notice = second.getByRole("alert");
  await expect(notice).toHaveText(
    "An answer was already submitted for question 1 in another tab.",
  );
  await expect(notice).toBeInViewport({ ratio: 1 });
  await expect(heading(second, 3)).toBeInViewport({ ratio: 1 });
  await expectApart(
    second.getByText("Not affiliated with LangChain"),
    notice,
    heading(second, 3),
  );

  // From there, it goes on as usual.
  await answer(second, await questionOnScreen(second));
  await second.getByRole("button", { name: "Next question" }).click();
  await expect(heading(second, 4)).toBeVisible();
  await expect(notice).toHaveCount(0);
  await expect(async () => {
    await comeBackTo(first);
    await expect(heading(first, 4)).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 10_000 });
  await expect(first.getByRole("alert")).toHaveCount(0);
  await context.close();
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
  await chooseWholeExam(page);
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
  expect(withOne).toBe(withBoth); // There's always room for both.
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
