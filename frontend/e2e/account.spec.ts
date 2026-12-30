import { expect, test, type Page } from "@playwright/test";
import {
  acceptDisclaimer,
  answerWithKeys,
  breakWorkOSOnce,
  createUser,
  passWorkOS,
  pressKeyOf,
  QUESTIONS,
  signIn,
  signOutButton,
} from "./helpers.ts";

/** Who is signed in, for the server. The page asks, so it's the browser that sends the cookie. */
const getUser = (page: Page) =>
  page.evaluate(async () => {
    const response = await fetch("/api/me");
    return ((await response.json()) as { user: unknown }).user;
  });

/** From the start page, and back to it by way of WorkOS's page. */
async function signOut(page: Page) {
  const backAgain = page.waitForEvent("load");
  await signOutButton(page).click();
  await backAgain;
}

/** Takes a practice quiz with the keys. It begins and ends on the start page. */
async function takeQuiz(page: Page) {
  await pressKeyOf(page.getByRole("button", { name: "Start quiz" }));
  for (let number = 1; number <= QUESTIONS.length; number++) {
    await expect(
      page.getByRole("heading", { name: `Question ${number} of 10` }),
    ).toBeVisible();
    await answerWithKeys(page);
    const next = number < QUESTIONS.length ? "Next question" : "See results";
    await pressKeyOf(page.getByRole("button", { name: next }));
  }
  await expect(page.getByText("Your score: 80%")).toBeVisible();
  await page.getByRole("link", { name: "Back to the start" }).click();
}

/** The address of each quiz in the history. It begins and ends on the start page. */
async function getHistory(page: Page) {
  await page.getByRole("link", { name: "Your history" }).click();
  const quizzes = page.getByRole("listitem").getByRole("link");
  await expect(quizzes.first()).toBeVisible();
  const addresses = await quizzes.evaluateAll((links) => links.map(String));
  await page.getByRole("link", { name: "Back to the start" }).click();
  return addresses;
}

test("a visitor signs in, stays signed in after a reload, and signs out", async ({
  page,
}) => {
  const email = await signIn(page);
  await acceptDisclaimer(page);
  await expect(page).toHaveURL("/");
  const user = { id: expect.stringMatching(/^user_/), email };
  expect(await getUser(page)).toEqual(user);

  await page.reload();
  await expect(signOutButton(page)).toBeVisible();
  expect(await getUser(page)).toEqual(user);

  await signOut(page);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("button", { name: "Start quiz" })).toBeVisible();
  await expect(signOutButton(page)).toBeHidden();
  expect(await getUser(page)).toBeNull();
});

test("a sign-in that didn't start in this browser signs nobody in, and the page says so once", async ({
  page,
}) => {
  await page.goto("/api/sign-in/callback?state=state&code=code");
  await expect(page.getByRole("alert")).toHaveText(
    "Signing in didn't work. Please try again.",
  );
  await expect(page).toHaveURL("/");
  expect(await getUser(page)).toBeNull();

  await page.reload();
  await expect(page.getByRole("button", { name: "Start quiz" })).toBeVisible();
  await expect(page.getByRole("alert")).toBeHidden();
});

test("signing in fails while WorkOS is down, and works again afterwards", async ({
  page,
}) => {
  const email = await createUser(page);
  await breakWorkOSOnce(page);
  await passWorkOS(page, email);
  await expect(page.getByRole("alert")).toBeVisible();
  expect(await getUser(page)).toBeNull();

  await signIn(page, email);
});

test("another tab follows when the visitor signs out, and in again", async ({
  page,
}) => {
  const email = await signIn(page);
  const otherTab = await page.context().newPage();
  await otherTab.goto("/");
  await acceptDisclaimer(otherTab);
  await expect(signOutButton(otherTab)).toBeVisible();

  await page.reload(); // The other tab has accepted the disclaimer.
  const loadedAgain = otherTab.waitForEvent("load");
  await signOut(page);
  await loadedAgain;
  await expect(
    otherTab.getByRole("button", { name: "Start quiz" }),
  ).toBeVisible();
  await expect(signOutButton(otherTab)).toBeHidden();

  await signIn(page, email);
  await expect(signOutButton(otherTab)).toBeVisible();
});

test("if signing out doesn't work, the visitor is still signed in after a reload", async ({
  page,
}) => {
  const email = await signIn(page);
  await acceptDisclaimer(page);
  await page.route("**/api/sign-out", (route) => route.abort());

  await signOutButton(page).click();
  await expect(page.getByRole("alert")).toHaveText(
    "Signing out didn't work. Please try again.",
  );

  await page.reload();
  await expect(signOutButton(page)).toBeVisible();
  expect(await getUser(page)).toMatchObject({ email });
});

test("a signed-in visitor takes a whole quiz while the API is down", async ({
  page,
}) => {
  await signIn(page);
  await acceptDisclaimer(page);
  await expect(page.getByRole("status")).toHaveText("10 questions");
  await page.route("**/api/**", (route) => route.abort());
  await page.reload();
  await expect(signOutButton(page)).toBeVisible();

  await takeQuiz(page);
  await expect(page.getByRole("link", { name: "Your history" })).toBeVisible();
  await expect(signOutButton(page)).toBeVisible();
});

test("a signed-in visitor has only their own quizzes, and leaves none of them behind", async ({
  page,
}) => {
  const history = page.getByRole("link", { name: "Your history" });
  const unfinished = page.getByRole("link", { name: /^Continue/ });
  await page.goto("/");
  await acceptDisclaimer(page);
  await takeQuiz(page);
  const before = await getHistory(page);

  const email = await signIn(page);
  await expect(history).toBeHidden();
  await takeQuiz(page);
  const own = await getHistory(page);
  expect(own).toHaveLength(1);
  expect(own).not.toEqual(before);
  await pressKeyOf(page.getByRole("button", { name: "Start quiz" }));
  await expect(
    page.getByRole("heading", { name: "Question 1 of 10" }),
  ).toBeVisible();
  await page.goBack();
  await expect(unfinished).toHaveText("Continue practice quiz (1 of 10)");

  await signOut(page);
  await expect(history).toBeVisible();
  await expect(unfinished).toBeHidden();
  expect(await getHistory(page)).toEqual(before);
  expect(
    await page.evaluate(
      "indexedDB.databases().then((all) => all.map(({ name }) => name))",
    ),
  ).toEqual(["langchain-quiz"]);
  expect(await page.evaluate("JSON.stringify(localStorage)")).not.toContain(
    email,
  );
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
  await acceptDisclaimer(otherDevice);
  expect(await getUser(otherDevice)).toEqual(user);

  await signOut(otherDevice);
  expect(await getUser(otherDevice)).toBeNull();
  await page.reload();
  await expect(signOutButton(page)).toBeVisible();
  expect(await getUser(page)).toEqual(user);
  await context.close();
});
