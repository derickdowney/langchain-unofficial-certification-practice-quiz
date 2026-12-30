import { expect, test, type Page } from "@playwright/test";
import {
  acceptDisclaimer,
  breakWorkOSOnce,
  createUser,
  passWorkOS,
  signIn,
} from "./helpers.ts";

/** Who is signed in, for the server. The page asks, so it's the browser that sends the cookie. */
const getUser = (page: Page) =>
  page.evaluate(async () => {
    const response = await fetch("/api/me");
    return ((await response.json()) as { user: unknown }).user;
  });

/** No page has a button for it yet (6D). */
async function signOut(page: Page) {
  const url = await page.evaluate(async () => {
    const response = await fetch("/api/sign-out", { method: "POST" });
    return ((await response.json()) as { url: string }).url;
  });
  await page.goto(url);
}

test("a visitor signs in, stays signed in after a reload, and signs out", async ({
  page,
}) => {
  const email = await signIn(page);
  await acceptDisclaimer(page);
  await expect(page.getByRole("button", { name: "Start quiz" })).toBeVisible();
  const user = { id: expect.stringMatching(/^user_/), email };
  expect(await getUser(page)).toEqual(user);

  await page.reload();
  expect(await getUser(page)).toEqual(user);

  await signOut(page);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("button", { name: "Start quiz" })).toBeVisible();
  expect(await getUser(page)).toBeNull();
});

test("a sign-in that didn't start in this browser signs nobody in", async ({
  page,
}) => {
  await page.goto("/api/sign-in/callback?state=state&code=code");
  await expect(page).toHaveURL("/?sign-in=failed");
  expect(await getUser(page)).toBeNull();
});

test("signing in fails while WorkOS is down, and works again afterwards", async ({
  page,
}) => {
  const email = await createUser(page);
  await breakWorkOSOnce(page);
  await passWorkOS(page, email);
  await expect(page).toHaveURL("/?sign-in=failed");
  expect(await getUser(page)).toBeNull();

  await signIn(page, email);
});

test("one user on two devices can sign out on one of them", async ({
  page,
  browser,
  baseURL,
}) => {
  const email = await signIn(page);
  const user = await getUser(page);
  const context = await browser.newContext({ baseURL });
  const otherDevice = await context.newPage();
  await signIn(otherDevice, email);
  expect(await getUser(otherDevice)).toEqual(user);

  await signOut(otherDevice);
  expect(await getUser(otherDevice)).toBeNull();
  expect(await getUser(page)).toEqual(user);
  await context.close();
});
