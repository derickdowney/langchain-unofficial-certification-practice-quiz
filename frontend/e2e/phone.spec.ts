import { devices, expect, test } from "@playwright/test";
import {
  SMALL_PHONE,
  WHOLE,
  acceptDisclaimer,
  answer,
  expectApart,
  feedbackLink,
  QUESTIONS,
  questionOnScreen,
} from "./helpers.ts";

test("a phone shows no keys, apart from the numbers of the choices and the arrows", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ ...devices["Pixel 7"], baseURL });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("10 questions");
  await expect(page.locator("kbd").first()).toBeAttached();
  await expect(page.locator("kbd").filter({ visible: true })).toHaveCount(0);

  await acceptDisclaimer(page);
  await page.getByRole("button", { name: "Start quiz" }).click();
  await expect(
    page.getByRole("heading", { name: "Question 1 of 10" }),
  ).toBeVisible();
  const question = await questionOnScreen(page);
  const choices = page.getByRole("group", { name: question.prompt });
  await expect(choices.locator("kbd").first()).toBeVisible();
  await answer(page, question);
  await expect(
    page.getByRole("button", { name: "Next question" }).locator("kbd"),
  ).toBeHidden();
  await expect(page.getByText("Explanation")).toBeVisible();
  await expect(page.locator("summary kbd")).toBeHidden();
  // The arrows are only their keys. The one that goes on would do the same as the button next to it.
  const back = page.getByRole("button", { name: /^Back/ });
  await expect(back.locator("kbd")).toBeVisible();
  await expect(back.getByText("Back")).toBeHidden();
  await expect(page.getByRole("button", { name: /^Forward/ })).toHaveCount(0);
  await context.close();
});

// The unit tests have no layout, so only this one sees where the button is.
test("a phone always shows the button that goes on, without scrolling", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ ...devices["Pixel 7"], baseURL });
  const page = await context.newPage();
  await page.goto("/");
  await acceptDisclaimer(page);
  await page.getByRole("button", { name: "Start quiz" }).click();
  const heading = (number: number) =>
    page.getByRole("heading", { name: `Question ${number} of 10` });
  const verdict = page.getByRole("status");
  const missed = page.getByText("Correct answer you missed");
  const next = page.getByRole("button", { name: /^(Next|See)/ });
  const back = page.getByRole("button", { name: /^Back/ });
  const forward = page.getByRole("button", { name: /^Forward/ });
  const explanation = page.getByText("Explanation");
  const links = page.getByText("Learn more:").locator("..");

  // Even after a short question it's at the end of the window, so the page doesn't move for it. This
  // window is high enough for every question with its explanation, which opens above the button.
  await page.setViewportSize({ width: 412, height: 1200 });
  await expect(heading(1)).toBeVisible();
  const place = await heading(1).boundingBox();
  await answer(page, await questionOnScreen(page));
  await expect(next).toBeInViewport(WHOLE);
  const button = (await next.boundingBox())!;
  expect(button.y + button.height).toBeGreaterThan(1200 - 20);
  await explanation.tap();
  const { y, height } = (await links.boundingBox())!;
  expect(y + height).toBeLessThan(button.y);
  expect(await next.boundingBox()).toEqual(button);
  expect(await heading(1).boundingBox()).toEqual(place);

  // From here on, every question is taller than the window, and the row at its end takes two lines.
  await page.setViewportSize({ width: 320, height: 320 });
  // Not even a long name in an explanation makes the page wider than that.
  const expectNarrow = () =>
    expect(page.locator("html")).toHaveJSProperty("scrollWidth", 320);
  await expectNarrow();
  for (let number = 2; number <= QUESTIONS.length; number++) {
    await next.click();
    await expect(heading(number)).toBeInViewport({ ratio: 1 });
    const question = await questionOnScreen(page);
    if (question.multiple) {
      await expect(page.getByRole("button", { name: "Submit" })).toBeInViewport(
        WHOLE,
      );
    }
    await answer(page, question);
    await expect(next).toBeInViewport(WHOLE);
    await expect(back).toBeInViewport(WHOLE);
    await expectApart(back, verdict, next);
    if (question.right) {
      await expect(missed).toBeInViewport({ ratio: 1 });
      await expectApart(missed, verdict, next);
    }
    await explanation.tap();
    await expect(links).toBeVisible();
    await expect(next).toBeInViewport(WHOLE);
    await expectApart(explanation, verdict, next);
    await expectNarrow();
    // At the end of the page, the row leaves the last line free.
    await page.getByRole("contentinfo").scrollIntoViewIfNeeded();
    await expect(feedbackLink(page)).toBeInViewport({ ratio: 1 });
    await expectApart(links, feedbackLink(page), back, verdict, next);
  }

  // An earlier question has both arrows.
  for (const number of [9, 8]) {
    await back.click();
    await expect(heading(number)).toBeInViewport({ ratio: 1 });
    await expect(next).toBeInViewport(WHOLE);
    await expectApart(back, forward, verdict, next);
  }
  await context.close();
});

// The disclaimer once filled most of a phone's screen. The unit tests have no layout, so only this one
// sees how much room it takes.
test("on a small phone, the disclaimer fits, and then leaves room for the page", async ({
  page,
}) => {
  await page.setViewportSize(SMALL_PHONE);
  await page.goto("/");
  // As wide as a phone's own font. On GitHub's computers, the site's font is wider than on any phone.
  const style = 'body { font-family: Arial, "Liberation Sans" }';
  await page.addStyleTag({ content: style });
  await expect(page.getByRole("status")).toHaveText("10 questions");
  const dialog = page.getByRole("dialog");
  for (const part of [
    dialog.getByRole("heading"),
    dialog.getByRole("button", { name: "I understand" }),
    dialog.getByRole("link"),
  ]) {
    await expect(part).toBeInViewport({ ratio: 1 }); // So the dialog doesn't have to scroll.
  }

  await acceptDisclaimer(page);
  const banner = page.getByRole("complementary", { name: "Disclaimer" });
  await expect(banner).toHaveText(/^Not affiliated with LangChain/);
  const { height } = (await banner.boundingBox())!;
  expect(height).toBeLessThan(45); // One line.
  // The start page fits in the window, down to its last row. Only the footer is below that.
  await expect(
    page.getByText("Sign in to track your progress across devices."),
  ).toBeInViewport({ ratio: 1 });
});

// Only an iPhone enlarges text, so this can't see it happen. It sees whether the page still forbids it.
test("no text grows when an iPhone is turned sideways", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "The computer versions of the others don't have this property.",
  );
  await page.goto("/");
  await expect(page.locator("html")).toHaveCSS("text-size-adjust", "100%");
});
