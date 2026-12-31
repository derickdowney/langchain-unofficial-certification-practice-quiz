// Whose quizzes the pages show: the browser's own, or those of the account.
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { openDB } from "idb";
import { expect, test } from "vitest";
import {
  ADA,
  bank,
  BOB,
  everythingLoaded,
  openSite,
  quiz,
  saveFinishedQuiz,
  server,
  startEachTestAfresh,
  TIME,
} from "@/app/test-helpers";
import { readQuiz, writeQuiz } from "@/features/take_quiz/store";
import { saveAccount, type Account } from "@/shared/account/store";
import { withDatabase, type Owner } from "@/shared/database";

startEachTestAfresh();

/** Opens a page. The server says who is signed in only when the test calls what this gives back. */
function open(address: string) {
  let respond: (response: Response) => void = () => {};
  openSite(address, (path, init) =>
    path === "/api/me"
      ? new Promise<Response>((resolve) => (respond = resolve))
      : server.fetch(path, init),
  );
  return (user: Account | null) => {
    server.signedIn = user;
    return act(async () => respond(Response.json({ user })));
  };
}

/** What the start page offers above its settings. */
const unfinished = () =>
  screen
    .queryAllByRole("link", { name: /^Continue/ })
    .map(({ textContent }) => textContent);
/** The quizzes in the list of the history. */
const titles = () =>
  [...document.querySelectorAll(".attempt-title")].map(
    ({ textContent }) => textContent,
  );
/** The finished quizzes that this browser has. */
const ids = (owner: Owner) =>
  withDatabase(owner, (db) => db.getAllKeys("attempts"));

test("what a signed-in visitor starts, finishes and clears is their own", async () => {
  const user = userEvent.setup();
  await saveFinishedQuiz(null);
  saveAccount(ADA);
  await open("/")(ADA);
  await user.click(await screen.findByRole("button", { name: "Start quiz" }));
  await user.click(await screen.findByRole("button", { name: "True" }));
  expect((await readQuiz(ADA.id, "practice"))?.answers).toEqual([[0]]);
  expect(await readQuiz(null, "practice")).toBeNull();

  await user.click(screen.getByRole("button", { name: "Next question" }));
  await user.click(screen.getByRole("button", { name: "True" }));
  await user.click(screen.getByRole("button", { name: "See results" }));
  await user.click(screen.getByRole("link", { name: "Back to the start" }));
  await user.click(await screen.findByRole("link", { name: "Your history" }));
  await waitFor(() => expect(titles()).toHaveLength(1));
  expect(await ids(ADA.id)).toHaveLength(1);

  await user.click(screen.getByRole("button", { name: "Clear history" }));
  await user.click(screen.getByRole("button", { name: "Yes, clear it" }));
  await waitFor(() => expect(titles()).toEqual([]));
  expect(screen.getByText("1 quiz is only in this browser.")).toBeVisible();
  expect(await ids(ADA.id)).toEqual([]);
  expect(await ids(null)).toHaveLength(1);
});

test("when the server says who is signed in, the start page has their quizzes, and keeps what is chosen", async () => {
  const user = userEvent.setup();
  await saveFinishedQuiz(null);
  await writeQuiz(null, quiz("practice", 0, "nobody's"));
  await writeQuiz(ADA.id, quiz("practice", 1, "Ada's"));
  await writeQuiz(ADA.id, quiz("exam", 1, "Ada's exam"));
  const answer = open("/");
  await screen.findByRole("link", { name: "Your history" });
  expect(unfinished()).toEqual(["Continue practice quiz (1 of 2)"]);
  await user.click(screen.getByRole("radio", { name: /^Exam Mode/ }));

  await answer(ADA);

  await waitFor(() =>
    expect(unfinished()).toEqual([
      "Continue exam (2 of 2)",
      "Continue practice quiz (2 of 2)",
    ]),
  );
  expect(await screen.findByRole("button", { name: "Sign out" })).toBeVisible();
  // The account has no finished quiz.
  expect(screen.queryByRole("link", { name: "Your progress" })).toBeNull();
  expect(screen.getByRole("radio", { name: /^Exam Mode/ })).toBeChecked();
});

test("the question whether to delete a quiz closes, and never deletes the one of somebody else", async () => {
  const user = userEvent.setup();
  await writeQuiz(null, quiz("practice", 0, "nobody's"));
  await writeQuiz(ADA.id, quiz("practice", 1, "Ada's"));
  const answer = open("/");
  await user.click(
    await screen.findByRole("button", { name: "Delete the practice quiz" }),
  );
  // By its name, because Ada is asked something else: whether to move the browser's own quiz into her account.
  const question = () =>
    screen.queryByRole("dialog", { name: /^Are you sure you want to delete/ });
  expect(question()).toBeVisible();

  await answer(ADA);

  await waitFor(() =>
    expect(unfinished()).toEqual(["Continue practice quiz (2 of 2)"]),
  );
  expect(question()).toBeNull();
  expect(await readQuiz(null, "practice")).not.toBeNull();
  expect(await readQuiz(ADA.id, "practice")).not.toBeNull();
});

test("signing in in another tab changes an open history at once", async () => {
  await saveFinishedQuiz(null);
  await saveFinishedQuiz(ADA.id, "exam");
  const answer = open("/history");
  await answer(null);
  await waitFor(() => expect(titles()).toEqual(["Practice quiz"]));

  act(() => {
    saveAccount(ADA);
    window.dispatchEvent(new StorageEvent("storage"));
  });

  await waitFor(() => expect(titles()).toEqual(["Exam: all topics"]));
});

test("if a session has ended, the browser's own quizzes are back, and the account's wait until it's back", async () => {
  await saveFinishedQuiz(null);
  await saveFinishedQuiz(ADA.id, "exam");
  await writeQuiz(ADA.id, quiz("practice", 1, "Ada's"));
  saveAccount(ADA);
  const answer = open("/history");
  await waitFor(() => expect(titles()).toEqual(["Exam: all topics"]));
  const signIn = () => screen.queryByRole("link", { name: "Sign in" });
  expect(signIn()).toBeNull();

  await answer(null);
  await waitFor(() => expect(titles()).toEqual(["Practice quiz"]));
  expect(signIn()).toHaveAttribute("href", "/api/sign-in");

  await open("/?sign-in=done")(ADA);
  await screen.findByRole("link", { name: "Your history" });
  expect(unfinished()).toEqual(["Continue practice quiz (2 of 2)"]);
  expect(await ids(ADA.id)).toHaveLength(1);
});

test.each([
  ["somebody is signed in", null, ADA],
  ["the session has ended", ADA, null],
  ["it's somebody else", ADA, BOB],
])(
  "a quiz goes on, and is saved where it began, although the page learns that %s",
  async (_, before, after) => {
    const user = userEvent.setup();
    const [began, other] = [before?.id ?? null, after?.id ?? null];
    await writeQuiz(began, quiz("exam", 0, "the exam"));
    await writeQuiz(other, quiz("exam", 1, "another one"));
    saveAccount(before);
    const answer = open("/exam");
    await user.click(await screen.findByRole("button", { name: "True" }));

    await answer(after);

    await user.click(screen.getByRole("button", { name: "Next question" }));
    await user.click(screen.getByRole("button", { name: "False" }));
    await user.click(screen.getByRole("button", { name: "See results" }));
    expect(await screen.findByText("Your score: 50%")).toBeVisible();
    await waitFor(async () => expect(await ids(began)).toEqual(["the exam"]));
    expect(await ids(other)).toEqual([]);
    expect((await readQuiz(other, "exam"))?.id).toBe("another one");

    // Every other page is about whoever is signed in now.
    await user.click(screen.getByRole("link", { name: "Back to the start" }));
    await waitFor(() =>
      expect(unfinished()).toEqual(["Continue exam (2 of 2)"]),
    );
  },
);

test("the questions are downloaded once for this browser, and not for each account", async () => {
  const downloads: string[] = [];
  const visit = async (account: Account | null) => {
    saveAccount(account);
    server.signedIn = account;
    openSite("/", (path, init) => {
      if (path !== "/api/question-bank") return server.fetch(path, init);
      if (new Headers(init?.headers).get("If-None-Match") === '"a"')
        return new Response(null, { status: 304 });
      downloads.push(account?.id ?? "nobody");
      return Response.json(bank, { headers: { ETag: '"a"' } });
    });
    await screen.findByRole("button", { name: "Start quiz" });
    await everythingLoaded();
  };

  await visit(ADA);
  await visit(BOB);
  await visit(null);

  expect(downloads).toEqual([ADA.id]);
});

test("quizzes from before there were accounts are still there", async () => {
  // Just as the app has written them until December 2026.
  const question = { ...bank.questions[0], prompt: "The old wording" };
  const practice = { ...quiz("practice", 1, "old"), questions: bank.questions };
  const before = await openDB("langchain-quiz", 3, {
    upgrade(db) {
      for (const store of ["bank", "quizzes", "attempts", "revisions"])
        db.createObjectStore(store);
    },
  });
  await before.put("bank", { bank, etag: '"a"' }, "current");
  await before.put("quizzes", { format: 4, quiz: practice }, "practice");
  await before.put("revisions", question, 1);
  const attempt = {
    id: "old-exam",
    mode: "exam",
    settings: null,
    bank_version: "a",
    started_at: TIME,
    finished_at: TIME,
    answers: [
      { question_id: "one", revision_id: 1, selected: [0], correct: true },
    ],
  };
  await before.put("attempts", attempt, attempt.id);
  before.close();

  await open("/")(null);
  await screen.findByRole("link", { name: "Your history" });
  expect(unfinished()).toEqual(["Continue practice quiz (2 of 2)"]);
  await userEvent.click(screen.getByRole("link", { name: "Your history" }));
  await userEvent.click(await screen.findByRole("link", { name: /^Exam/ }));
  expect(await screen.findByText("Your score: 100%")).toBeVisible();
  await userEvent.click(screen.getByText("Review Results"));
  expect(await screen.findByText("The old wording")).toBeInTheDocument();
});
