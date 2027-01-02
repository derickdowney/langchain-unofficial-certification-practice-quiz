import { expect, test, type Page, type Route } from "@playwright/test";
import {
  acceptDisclaimer,
  answerWithKeys,
  breakWorkOSOnce,
  chooseWholeExam,
  createUser,
  openExamTopics,
  passWorkOS,
  pressKeyOf,
  questionOnScreen,
  QUESTIONS,
  signIn,
  signInLink,
  signOutButton,
  SMALL_PHONE,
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

/** What this browser keeps. These tests are type-checked without the DOM's types. */
const getDatabases = (page: Page) =>
  page.evaluate(
    "indexedDB.databases().then((all) => all.map(({ name }) => name))",
  );
const getStorage = (page: Page) =>
  page.evaluate("JSON.stringify(localStorage)");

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
  await expect(signInLink(page)).toBeVisible();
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
  await page.goto("/");
  await acceptDisclaimer(page);
  await breakWorkOSOnce(page);
  await signInLink(page).click();
  await passWorkOS(page, email);
  await expect(page.getByRole("alert")).toHaveText(
    "Signing in didn't work. Please try again.",
  );
  expect(await getUser(page)).toBeNull();

  await signInLink(page).click();
  await passWorkOS(page, email);
  await expect(signOutButton(page)).toBeVisible();
  await expect(page.getByRole("alert")).toBeHidden();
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

test("the start page has everything in the same place with and without an account", async ({
  page,
}) => {
  const modes = page.getByRole("group", { name: "Mode" });
  await page.goto("/");
  await acceptDisclaimer(page);
  await expect(modes).toBeVisible();
  const place = await modes.boundingBox();

  await signIn(page);
  await expect(modes).toBeVisible();
  expect(await modes.boundingBox()).toEqual(place);
});

test("a signed-in visitor has only their own quizzes, and leaves none of them behind", async ({
  page,
}) => {
  const question = page.getByRole("dialog", { name: /^Move the quiz/ });
  const history = page.getByRole("link", { name: "Your history" });
  const unfinished = page.getByRole("link", { name: /^Continue/ });
  await page.goto("/");
  await acceptDisclaimer(page);
  await takeQuiz(page);
  const before = await getHistory(page);

  const email = await signIn(page);
  await expect(question).toBeVisible();
  await page.keyboard.press("Escape"); // The same as "No, leave it here".
  await expect(question).toBeHidden();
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
  expect(await getDatabases(page)).toEqual(["langchain-quiz"]);
  expect(await getStorage(page)).not.toContain(email);

  // It asks only once. After that, the history page still has the button.
  await signIn(page, email);
  expect(await getHistory(page)).toEqual(own);
  await history.click();
  await page.getByRole("button", { name: "Move it into your account" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByText("only in this browser")).toBeHidden();
  await page.getByRole("link", { name: "Back to the start" }).click();
  expect(await getHistory(page)).toEqual([...own, ...before]);
});

test("a visitor who signs in has their quizzes and gold stars in the account with one Enter, also on another device", async ({
  page,
  browser,
  baseURL,
}) => {
  /** From the start page, and back to it. */
  const readStart = async (device: Page) => {
    await expect(unfinished(device)).toHaveText(
      "Continue practice quiz (3 of 10)",
    );
    await openExamTopics(device);
    const topics = device.getByRole("checkbox", { name: /gold star$/ });
    await expect(topics.first()).toBeVisible();
    const stars = await topics.count();
    return { stars, history: await getHistory(device) };
  };
  await page.goto("/");
  await acceptDisclaimer(page);
  await takeQuiz(page);
  await openExamTopics(page);
  await page.getByRole("checkbox", { name: /^Topic Three/ }).check();
  await page.getByRole("button", { name: "Start quiz" }).click();
  for (const [i, next] of ["Next question", "See results"].entries()) {
    await expect(heading(page, `Question ${i + 1} of 2`)).toBeVisible();
    await answerWithKeys(page);
    await pressKeyOf(page.getByRole("button", { name: next }));
  }
  await expect(page.getByText("Your score: 100%")).toBeVisible();
  await page.getByRole("link", { name: "Back to the start" }).click();
  await page.getByRole("radio", { name: /^Practice Mode/ }).check();
  await startQuiz(page);
  await answerUpTo(page, 2);
  await expect(heading(page, "Question 3 of 10")).toBeVisible();
  await page.goBack();
  const before = await readStart(page);
  expect(before.history).toHaveLength(2);

  const email = await createUser(page);
  await page.getByRole("link", { name: "Your history" }).click();
  await expect(page.getByText(/^Kept in this browser only/)).toContainText(
    "Sign in to keep it in an account.",
  );
  await signInLink(page).click();
  await passWorkOS(page, email);
  const question = page.getByRole("dialog");
  await expect(question).toContainText(
    `There are 2 finished quizzes with ${before.stars} gold stars, and an unfinished practice quiz.`,
  );
  await page.keyboard.press("Enter");
  await expect(question).toBeHidden();
  expect(await readStart(page)).toEqual(before);

  const context = await browser.newContext({ baseURL });
  const laptop = await context.newPage();
  await laptop.goto("/");
  await acceptDisclaimer(laptop);
  await signInLink(laptop).click();
  await passWorkOS(laptop, email);
  expect(await readStart(laptop)).toEqual(before);
  await context.close();

  await signOut(page);
  await expect(unfinished(page)).toBeHidden();
  await page.goto("/history");
  await expect(page.getByText("Your history is empty.")).toBeVisible();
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

// A quiz that goes on on the user's other device.

const deviceTest = test.extend<{ laptop: Page }>({
  /** Another device of the user who is signed in on `page`, which is the phone. Both are on the start page. */
  laptop: async ({ page, browser, baseURL }, runTest) => {
    const email = await signIn(page);
    await acceptDisclaimer(page);
    const context = await browser.newContext({ baseURL });
    const laptop = await context.newPage();
    await signIn(laptop, email);
    await acceptDisclaimer(laptop);
    await runTest(laptop);
    await context.close();
  },
});

const heading = (device: Page, name: string | RegExp) =>
  device.getByRole("heading", { name });
const unfinished = (device: Page) =>
  device.getByRole("link", { name: /^Continue/ });
/** The question on the screen with its choices, and what became of them. */
const readQuestion = (device: Page) =>
  device.getByRole("group").first().innerText(); // The second one is the explanation.

/**
 * Answers the questions from here to the last of these numbers, and goes on from it. It reads the first number at
 * once, so after a key press, wait for the question first.
 */
async function answerUpTo(device: Page, last: number) {
  const text = await heading(device, /^Question/).innerText();
  for (let number = parseInt(text.split(" ")[1]); number <= last; number++) {
    await expect(heading(device, `Question ${number} of 10`)).toBeVisible();
    await answerWithKeys(device);
    const next = number < QUESTIONS.length ? "Next question" : "See results";
    await pressKeyOf(device.getByRole("button", { name: next }));
  }
}

/** For a check that waits: how many answers each quiz in the account has, the newest quiz first. */
const pollAnswered = (device: Page) =>
  expect.poll(async () =>
    (await getSaved(device)).map((quiz) => quiz.answered),
  );
const inAccount = (device: Page, ...answered: number[]) =>
  pollAnswered(device).toEqual(answered);

/** Opens the site again, and goes on with its unfinished quiz. */
async function goOn(device: Page, name: string) {
  await device.goto("/");
  await expect(unfinished(device)).toHaveText(name);
  await unfinished(device).click();
}

/** Gives an answer that `answerWithKeys` wouldn't give. */
async function answerDifferently(device: Page) {
  const { pick, multiple } = await questionOnScreen(device);
  const choices = device
    .getByRole("group")
    .getByRole(multiple ? "checkbox" : "button");
  for (const choice of await choices.all()) {
    const isPicked = await Promise.all(
      pick.map((name) =>
        device
          .getByRole(multiple ? "checkbox" : "button", { name, exact: true })
          .and(choice)
          .count(),
      ),
    );
    if (!isPicked.includes(1)) {
      await pressKeyOf(choice);
      break;
    }
  }
  if (multiple) {
    await pressKeyOf(device.getByRole("button", { name: "Submit" }));
  }
}

deviceTest(
  "a quiz goes on on another device just where it was, and the first answer to a question counts",
  async ({ page: phone, laptop }) => {
    await startQuiz(phone);
    await answerUpTo(phone, 2);
    await expect(heading(phone, "Question 3 of 10")).toBeVisible();
    const question = await readQuestion(phone);
    await inAccount(phone, 2);

    await goOn(laptop, "Continue practice quiz (3 of 10)");
    await expect(heading(laptop, "Question 3 of 10")).toBeVisible();
    expect(await readQuestion(laptop)).toBe(question);
    await answerWithKeys(laptop);
    const next = laptop.getByRole("button", { name: "Next question" });
    await expect(next).toBeVisible(); // Only then does the page show the answer.
    const answered = await readQuestion(laptop);
    expect(answered).not.toBe(question);
    await pressKeyOf(next);
    await expect(heading(laptop, "Question 4 of 10")).toBeVisible();
    await answerUpTo(laptop, 4);
    await inAccount(laptop, 4);

    // The phone still shows question 3.
    await answerDifferently(phone);
    await expect(phone.getByRole("alert")).toHaveText(
      "An answer was already submitted for question 3 on another device.",
    );
    await expect(heading(phone, "Question 5 of 10")).toBeVisible();
    await phone.keyboard.press("ArrowLeft");
    await phone.keyboard.press("ArrowLeft");
    await expect(heading(phone, "Question 3 of 10")).toBeVisible();
    expect(await readQuestion(phone)).toBe(answered);

    // From here on, it's up to date.
    await phone.reload();
    await answerUpTo(phone, 5);
    await inAccount(phone, 5);
  },
);

deviceTest(
  "a quiz that is finished on one device is finished on the other",
  async ({ page: phone, laptop }) => {
    await startQuiz(phone);
    await answerUpTo(phone, 1);
    await inAccount(phone, 1);
    await goOn(laptop, "Continue practice quiz (2 of 10)");
    await answerUpTo(laptop, 10);
    await expect(laptop.getByText("Your score: 80%")).toBeVisible();
    await inAccount(laptop, 10);

    // The phone still shows question 2.
    await answerDifferently(phone);
    await expect(phone.getByText("Your score: 80%")).toBeVisible();
    await expect(phone.getByRole("alert")).toHaveText(
      "An answer was already submitted for question 2 on another device.",
    );

    await phone.goto("/");
    await expect(
      phone.getByRole("button", { name: "Start quiz" }),
    ).toBeVisible();
    expect(await getHistory(phone)).toHaveLength(1);
    await expect(unfinished(phone)).toBeHidden();
  },
);

deviceTest(
  "a new quiz on one device takes the place of the older one on the other",
  async ({ page: phone, laptop }) => {
    await startQuiz(phone);
    await answerUpTo(phone, 1);
    await inAccount(phone, 1);
    await laptop.goto("/");
    await expect(unfinished(laptop)).toBeVisible();
    laptop.once("dialog", (dialog) => dialog.accept()); // It asks first.
    await startQuiz(laptop);
    await answerUpTo(laptop, 3);
    await inAccount(laptop, 3);

    await answerWithKeys(phone);

    await expect(phone.getByRole("alert")).toHaveText(
      "You started this quiz on another device. It replaced the one that was open here.",
    );
    await expect(heading(phone, "Question 4 of 10")).toBeVisible();
    await expect(heading(laptop, "Question 4 of 10")).toBeVisible();
    expect(await readQuestion(phone)).toBe(await readQuestion(laptop));
    await inAccount(phone, 3);
  },
);

deviceTest(
  "two quizzes that began without a network are both kept, and offered one after the other",
  async ({ page: phone, laptop }) => {
    for (const [device, last] of [
      [phone, 1],
      [laptop, 2],
    ] as const) {
      await device.context().setOffline(true);
      await startQuiz(device);
      await answerUpTo(device, last);
      await expect(heading(device, `Question ${last + 1} of 10`)).toBeVisible();
      await device.context().setOffline(false);
    }
    await phone.reload();
    // The laptop's can be there already, if its last answer was sent when it was online again.
    await pollAnswered(phone).toContain(1);
    await laptop.reload();
    await inAccount(laptop, 2, 1);

    // The laptop's is the later one.
    await phone.goto("/");
    await expect(unfinished(phone)).toHaveText(
      "Continue practice quiz (3 of 10)",
    );
    await phone
      .getByRole("button", { name: "Delete the practice quiz" })
      .click();
    await phone.getByRole("button", { name: "Yes, delete it" }).click();
    await inAccount(phone, 1);
    await goOn(phone, "Continue practice quiz (2 of 10)");
    await expect(heading(phone, "Question 2 of 10")).toBeVisible();
  },
);

deviceTest(
  "nothing on the start page moves when quizzes arrive from another device",
  async ({ page: phone, laptop }) => {
    await startQuiz(phone);
    await inAccount(phone, 0);
    await phone.goto("/");
    await chooseWholeExam(phone);
    await phone.getByRole("button", { name: "Start quiz" }).click();
    await inAccount(phone, 0, 0);

    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await laptop.route("**/api/attempts", async (route) => {
      await held;
      await route.continue();
    });
    await laptop.setViewportSize(SMALL_PHONE);
    await laptop.reload();
    const start = laptop.getByRole("button", { name: "Start quiz" });
    await expect(start).toBeVisible();
    await expect(unfinished(laptop)).toHaveCount(0);
    const before = await start.boundingBox();

    release();
    await expect(unfinished(laptop)).toHaveCount(2);
    expect(await start.boundingBox()).toEqual(before);
  },
);

deviceTest(
  "an account that is deleted on one device is gone on both, and the same email address starts anew",
  async ({ page: phone, laptop }) => {
    const { id, email } = (await getUser(phone)) as {
      id: string;
      email: string;
    };
    await startQuiz(phone);
    await answerUpTo(phone, 10);
    await inAccount(phone, 10);
    await laptop.reload();
    expect(await getHistory(laptop)).toHaveLength(1);
    const deleteButton = phone.getByRole("button", { name: "Delete account" });
    const question = phone.getByRole("dialog");
    await phone.getByRole("link", { name: "About" }).click();

    // A "No" changes nothing, and nor does a failure.
    await deleteButton.click();
    await expect(question).toContainText(
      "Your quiz and your progress will be gone on all of your devices.",
    );
    await phone.keyboard.press("Enter");
    await expect(question).toBeHidden();
    await phone.route("**/api/me", (route) => route.abort());
    await deleteButton.click();
    await phone.getByRole("button", { name: "Yes, delete it" }).click();
    await expect(phone.getByRole("alert")).toHaveText(
      "Deleting your account didn't work. Please try again.",
    );
    await phone.unroute("**/api/me");
    await inAccount(phone, 10);

    await deleteButton.click();
    await phone.getByRole("button", { name: "Yes, delete it" }).click();
    const expectGone = async (device: Page) => {
      await expect(device.getByRole("alert")).toHaveText(
        "Your account was deleted.",
      );
      await expect(device).toHaveURL("/");
      await expect(signOutButton(device)).toBeHidden();
      expect(await getUser(device)).toBeNull();
      expect(await getDatabases(device)).toEqual(["langchain-quiz"]);
      expect(await getStorage(device)).not.toContain(id);
      await device.reload();
      await expect(
        device.getByRole("button", { name: "Start quiz" }),
      ).toBeVisible();
      await expect(device.getByRole("alert")).toBeHidden();
    };
    await expectGone(phone);
    // The laptop still shows its page. It learns of it when it opens the next one.
    await laptop.goto("/history");
    await expectGone(laptop);

    await createUser(phone, email);
    await signIn(phone, email);
    expect(await getUser(phone)).toEqual({
      id: expect.not.stringMatching(id),
      email,
    });
    await phone.goto("/history");
    await expect(phone.getByText("Your history is empty.")).toBeVisible();
  },
);
