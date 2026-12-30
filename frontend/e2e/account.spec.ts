import { expect, test, type Page, type Route } from "@playwright/test";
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

/** The quizzes in the account, as the server has them: the ID of each, and how many answers it has. */
const getSaved = (page: Page) =>
  page.evaluate(async () => {
    const response = await fetch("/api/attempts");
    const { attempts } = (await response.json()) as {
      attempts: { id: string; answers: { selected: unknown }[] }[];
    };
    return attempts.map(({ id, answers }) => ({
      id,
      answered: answers.filter(({ selected }) => selected !== null).length,
    }));
  });

/** From the start page, and back to it by way of WorkOS's page. */
async function signOut(page: Page) {
  const backAgain = page.waitForEvent("load");
  await signOutButton(page).click();
  await backAgain;
}

/** From the start page to the first question of a new practice quiz. */
async function startQuiz(page: Page) {
  await pressKeyOf(page.getByRole("button", { name: "Start quiz" }));
  await expect(
    page.getByRole("heading", { name: "Question 1 of 10" }),
  ).toBeVisible();
}

/** Takes a practice quiz with the keys. It begins and ends on the start page. */
async function takeQuiz(page: Page) {
  await startQuiz(page);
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

test("a signed-in visitor takes a whole quiz while the API is down, and it goes to the account afterwards", async ({
  page,
}) => {
  await signIn(page);
  await acceptDisclaimer(page);
  await page.goto("/history");
  await expect(page.getByText("Your history is empty.")).toBeVisible();
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/");
  await expect(signOutButton(page)).toBeVisible();

  await takeQuiz(page);
  const [address] = await getHistory(page);
  await signOutButton(page).click();
  await expect(page.getByRole("alert")).toHaveText(
    "Signing out didn't work. Please try again.",
  );

  await page.unroute("**/api/**");
  expect(await getSaved(page)).toEqual([]);
  await page.reload();
  await expect
    .poll(() => getSaved(page))
    .toEqual([{ id: address.split("/").at(-1), answered: 10 }]);
  expect(await getHistory(page)).toEqual([address]);
});

test("answers that couldn't be sent go along with the next one", async ({
  page,
}) => {
  await signIn(page);
  await acceptDisclaimer(page);
  await startQuiz(page);
  const answered = async () =>
    (await getSaved(page)).map((quiz) => quiz.answered);
  await expect.poll(answered).toEqual([0]);

  const next = page.getByRole("button", { name: "Next question" });
  await page.route("**/api/attempts/**", (route) => route.abort());
  for (const number of [2, 3, 4]) {
    await answerWithKeys(page);
    await pressKeyOf(next);
    await expect(
      page.getByRole("heading", { name: `Question ${number} of 10` }),
    ).toBeVisible();
  }
  await page.unroute("**/api/attempts/**");
  expect(await answered()).toEqual([0]);

  await answerWithKeys(page);
  await expect.poll(answered).toEqual([4]);
});

test("a quiz is on the user's other device too, just as it was, until the history is cleared on one of them", async ({
  page,
  browser,
  baseURL,
}) => {
  /** From the start page to the only quiz in the history, and its questions with their answers. */
  const readResults = async (device: Page) => {
    await device.getByRole("link", { name: "Your history" }).click();
    await device.getByRole("listitem").getByRole("link").click();
    await expect(device.getByText("Your score: 80%")).toBeVisible();
    await device.getByText("Review Results").click();
    const questions = device.getByRole("article");
    await expect(questions).toHaveCount(QUESTIONS.length);
    return questions.allTextContents();
  };
  const email = await signIn(page);
  await acceptDisclaimer(page);
  await takeQuiz(page);
  const results = await readResults(page);

  const context = await browser.newContext({ baseURL });
  const otherDevice = await context.newPage();
  // Two of the questions have changed since. It downloads the bank only once.
  const changeBank = async (route: Route) => {
    const response = await route.fetch();
    const bank = (await response.json()) as {
      questions: { revision_id: number; prompt: string }[];
    };
    for (const question of bank.questions.slice(0, 2)) {
      question.revision_id += 1000;
      question.prompt = "A new wording";
    }
    await route.fulfill({ response, json: bank });
  };
  await otherDevice.route("**/api/question-bank", changeBank, { times: 1 });
  await signIn(otherDevice, email);
  await acceptDisclaimer(otherDevice);
  expect(await readResults(otherDevice)).toEqual(results);
  await otherDevice.goto("/progress");
  await expect(
    otherDevice.getByRole("heading", { name: "You know 8 of 10 questions" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Back to your history" }).click();
  await page.getByRole("button", { name: "Clear history" }).click();
  await page.getByRole("button", { name: "Yes, clear it" }).click();
  await expect(page.getByText("Your history is empty.")).toBeVisible();
  await otherDevice.reload();
  await expect(otherDevice.getByText("Your history is empty.")).toBeVisible();
  await context.close();
});

test("an unfinished quiz that is replaced or deleted goes from the account too", async ({
  page,
}) => {
  const ids = async () => (await getSaved(page)).map(({ id }) => id);
  await signIn(page);
  await acceptDisclaimer(page);
  await startQuiz(page);
  await expect.poll(ids).toHaveLength(1);
  const [first] = await ids();

  await page.goto("/");
  page.once("dialog", (dialog) => dialog.accept()); // It asks first.
  await startQuiz(page);
  await expect.poll(ids).toEqual([expect.not.stringMatching(first)]);

  await page.goto("/");
  await page.getByRole("button", { name: "Delete the practice quiz" }).click();
  await page.getByRole("button", { name: "Yes, delete it" }).click();
  await expect.poll(ids).toEqual([]);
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
  await startQuiz(page);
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

  await signIn(page, email);
  expect(await getHistory(page)).toEqual(own);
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
