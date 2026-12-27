import { expect, test } from "@playwright/test";
import { acceptDisclaimer } from "./helpers.ts";

test("the browser tab has an icon", async ({ page }) => {
  await page.goto("/");
  const file = await page.locator('link[rel="icon"]').getAttribute("href");
  const icon = await page.request.get(file!);
  // A wrong address would get index.html.
  expect(icon.headers()["content-type"]).toBe("image/png");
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
