import { expect, test } from "@playwright/test";
import {
  acceptDisclaimer,
  expectApart,
  questionOnScreen,
  SMALL_PHONE,
} from "./helpers.ts";

test("the browser tab has an icon", async ({ page }) => {
  await page.goto("/");
  const file = await page.locator('link[rel="icon"]').getAttribute("href");
  const icon = await page.request.get(file!);
  // A wrong address would get index.html.
  expect(icon.headers()["content-type"]).toBe("image/png");
});

// As large as two lines allow. So with a wider font, as on GitHub, it could need a third one.
test("on a computer, the site's name takes two lines", async ({ page }) => {
  await page.goto("/");
  await acceptDisclaimer(page);
  const widths = await page.evaluate<number[]>(`
    const name = document.createRange();
    name.selectNodeContents(document.querySelector("h1"));
    Array.from(name.getClientRects(), ({ width }) => width); // One for each line.
  `);
  expect(widths).toHaveLength(2);
  // "Unofficial LangChain", and below it the longer "Certification Practice Quiz".
  expect(widths[0]).toBeLessThan(widths[1]);
});

test("the footer's button changes the theme, and the browser remembers it", async ({
  page,
}) => {
  const white = "rgb(255, 255, 255)";
  const dark = "rgb(20, 20, 20)";
  const body = page.locator("body");
  await page.goto("/");
  await acceptDisclaimer(page);
  await expect(page.getByRole("contentinfo")).toBeInViewport({ ratio: 1 });

  // At first the page follows the device.
  await expect(body).toHaveCSS("background-color", white);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(body).toHaveCSS("background-color", dark);
  await page.emulateMedia({ colorScheme: "light" });
  await page.getByRole("button", { name: "Theme: system" }).click();
  await expect(body).toHaveCSS("background-color", dark);

  // The click left the focus alone, so the keyboard still works as before it.
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Question 1 of 10" }),
  ).toBeVisible();

  // The page is dark before the app's code runs. Otherwise it would flash white on every visit.
  await page.route("**/*.js", (route) => route.abort());
  await page.reload();
  await expect(page.locator("#root")).toBeEmpty();
  await expect(body).toHaveCSS("background-color", dark);
});

test("the footer leads to the page about the site, and the Back button to the question again", async ({
  page,
}) => {
  await page.goto("/");
  await acceptDisclaimer(page);
  await page.getByRole("button", { name: "Start quiz" }).click();
  const heading = page.getByRole("heading", { name: "Question 1 of 10" });
  await expect(heading).toBeVisible();
  const question = await questionOnScreen(page);

  // The site isn't loaded again, which would take seconds when the server has been idle.
  const loaded: string[] = [];
  page.on("request", (request) => {
    if (request.isNavigationRequest()) loaded.push(request.url());
  });
  const about = page
    .getByRole("contentinfo")
    .getByRole("link", { name: "About" });
  await about.click();
  await expect(
    page.getByRole("heading", { name: "About this site" }),
  ).toBeFocused();
  await expect(page.getByRole("img")).toHaveJSProperty("naturalWidth", 614);
  await about.click(); // On the page itself, it adds no step to go back.
  await page.goBack();
  await expect(heading).toBeVisible();
  expect(await questionOnScreen(page)).toBe(question);
  expect(loaded).toEqual([]);

  // With Ctrl or ⌘, a link opens a new tab.
  const newTab = page.context().waitForEvent("page");
  await about.click({ modifiers: ["ControlOrMeta"] });
  await expect(await newTab).toHaveURL(/\/about$/);
  await expect(heading).toBeVisible();
});

test("WorkOS's page can link to what an account keeps", async ({ page }) => {
  const heading = page.getByRole("heading", { name: "If you sign in" });
  await page.setViewportSize(SMALL_PHONE);
  await page.goto("/about#sign-in");
  await expect(heading).toBeInViewport({ ratio: 1 });
  await expect(heading).toBeFocused();
  // It isn't below the banner at the top.
  await expectApart(heading, page.getByRole("complementary"));
  // There is nothing to delete, because nobody is signed in.
  await expect(
    page.getByRole("button", { name: "Delete account" }),
  ).toBeHidden();

  await page
    .getByRole("contentinfo")
    .getByRole("link", { name: "About" })
    .click();
  await expect(
    page.getByRole("heading", { name: "About this site" }),
  ).toBeInViewport({ ratio: 1 });
});

test("the disclaimer covers the start page until it's accepted, but never the page about the site", async ({
  page,
}) => {
  const dialog = page.getByRole("dialog");
  const link = dialog.getByRole("link", { name: "Learn more" });
  const heading = page.getByRole("heading", { name: "About this site" });
  await page.goto("/");
  await link.click();
  await expect(heading).toBeFocused();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(heading).toBeFocused();
  await expect(dialog).toBeHidden();

  await page.getByRole("link", { name: "Back to the start" }).click();
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(heading).toBeFocused();
  await expect(dialog).toBeHidden();
  await page.goForward();
  await expect(dialog).toBeVisible();

  // A new tab leaves the dialog where it is.
  const newTab = page.context().waitForEvent("page");
  await link.click({ modifiers: ["ControlOrMeta"] });
  await expect(await newTab).toHaveURL(/\/about$/);
  await expect(dialog).toBeVisible();

  await acceptDisclaimer(page);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText("10 questions");
  await expect(dialog).toBeHidden();
});
