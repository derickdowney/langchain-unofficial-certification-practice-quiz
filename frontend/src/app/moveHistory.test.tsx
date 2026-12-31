// Moving the browser's own quizzes into an account: the question on the start page, and the line on the history page.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import {
  ADA,
  bank,
  BOB,
  everythingLoaded,
  hold,
  openSite,
  quiz,
  server,
  startEachTestAfresh,
  TIME,
} from "@/app/test-helpers";
import { missedQuestions } from "@/features/configure_quiz/logic";
import { toAttempt } from "@/features/take_quiz/logic";
import { writeQuiz } from "@/features/take_quiz/store";
import { knownOverTime } from "@/features/view_progress/logic";
import { saveAccount, type Account } from "@/shared/account/store";
import { givenAnswers, type Attempt } from "@/shared/attempts/attempt";
import {
  readAttempt,
  readAttempts,
  saveAttempt,
} from "@/shared/attempts/store";
import { withDatabase } from "@/shared/database";
import type { QuizMode } from "@/shared/quiz_settings";
import { bestExams } from "@/shared/ranks";

startEachTestAfresh();

/** A visitor without an account has finished this quiz, with only right answers. An exam wins a gold star. */
async function finish(id: string, mode: QuizMode = "practice", at = TIME) {
  const attempt = toAttempt(quiz(mode, 2, id), at);
  await saveAttempt(null, attempt, bank.questions);
}

/** The page loads with this account signed in. */
function openAs(
  account: Account | null,
  address = "/",
  answer?: Parameters<typeof openSite>[1],
) {
  saveAccount(account);
  server.signedIn = account;
  openSite(address, answer);
}

const FAILED = "Moving them didn't work. Please try again.";

const dialog = () => screen.queryByRole("dialog", { name: /^Move the quiz/ });
const button = (name: string | RegExp) => screen.findByRole("button", { name });
/** What is in the row below "Start quiz". */
const links = () =>
  [...document.querySelectorAll(".history-links > *")].map(
    ({ textContent }) => textContent,
  );
const titles = () =>
  [...document.querySelectorAll(".attempt-title")].map(
    ({ textContent }) => textContent,
  );

/** What is still in the browser's own database. */
const here = () =>
  withDatabase(null, async (db) => ({
    finished: await db.getAllKeys("attempts"),
    questions: await db.getAllKeys("revisions"),
    inProgress: await db.getAllKeys("quizzes"),
  }));
const NOTHING = { finished: [], questions: [], inProgress: [] };

/** The server, but it can be reached only while this is on. */
function network() {
  const state = { isOn: true };
  const fetch: typeof server.fetch = async (path, init) => {
    if (!state.isOn) throw new TypeError("no network");
    return server.fetch(path, init);
  };
  return Object.assign(state, { fetch });
}

test("somebody who signs in can move everything into their account, and then has it there", async () => {
  const user = userEvent.setup();
  await finish("later", "practice", "2026-12-18T10:00:00.000Z");
  await finish("a star", "exam", "2026-12-17T10:00:00.000Z");
  await writeQuiz(null, quiz("practice", 1, "unfinished"));
  await writeQuiz(null, quiz("exam", 2, "a star")); // Its results are still on its page.
  openAs(ADA);
  expect(
    await screen.findByText(
      "There are 2 finished quizzes with a gold star, and an unfinished practice quiz.",
    ),
  ).toBeVisible();
  const choices = within(dialog()!).getAllByRole("button");
  expect(choices.map(({ textContent }) => textContent)).toEqual([
    "Yes, move them",
    "No, leave them here",
  ]);

  await user.click(choices[0]);

  await waitFor(() => expect(dialog()).toBeNull());
  // The oldest first. The unfinished one began before the others ended.
  expect([...server.quizzes.keys()]).toEqual(["unfinished", "a star", "later"]);
  expect(await here()).toEqual(NOTHING);
  expect(
    screen.getByRole("link", { name: "Continue practice quiz (2 of 2)" }),
  ).toBeVisible();
  expect(links()).toEqual(["Your history", "Your progress", "Sign out"]);
  await user.click(screen.getByRole("radio", { name: /^Exam Mode/ }));
  expect(document.querySelector(".star-count")).toHaveTextContent("1 of 1");

  await user.click(screen.getByRole("link", { name: "Your history" }));
  await waitFor(() =>
    expect(titles()).toEqual(["Practice quiz", "Exam: all topics"]),
  );
  expect(screen.queryByText(/only in this browser/)).toBeNull();
});

test("after a No, everything stays here, and this account is never asked again", async () => {
  const user = userEvent.setup();
  await finish("a");
  openAs(ADA);
  await user.click(await button("No, leave it here"));
  expect(dialog()).toBeNull();
  expect((await here()).finished).toEqual(["a"]);

  for (const account of [ADA, null, ADA]) {
    openAs(account); // Also after signing out and in again.
    await button("Start quiz");
    await everythingLoaded();
    expect(dialog()).toBeNull();
  }
  expect(server.quizzes.size).toBe(0);

  openAs(BOB);
  await button("Yes, move it");
});

test("Escape is a No", async () => {
  await finish("a");
  openAs(ADA);
  await button("Yes, move it");

  fireEvent(dialog()!, new Event("cancel", { cancelable: true }));

  expect(dialog()).toBeNull();
  openAs(ADA);
  await button("Start quiz");
  await everythingLoaded();
  expect(dialog()).toBeNull();
  expect((await here()).finished).toEqual(["a"]);
});

test("after a No, the start page leads to a button on the history page that moves them", async () => {
  const user = userEvent.setup();
  await finish("a");
  await writeQuiz(null, quiz("exam", 1, "unfinished"));
  openAs(ADA);
  await user.click(await button("No, leave them here"));
  expect(links()).toEqual(["Your history", "Sign out"]); // The account has no progress to show.

  await user.click(screen.getByRole("link", { name: "Your history" }));
  expect(
    await screen.findByText("2 quizzes are only in this browser."),
  ).toBeVisible();
  expect(screen.queryByText("Your history is empty.")).toBeNull();
  await user.click(await button("Move them into your account"));

  await waitFor(() => expect(screen.queryByText(/only in this/)).toBeNull());
  expect(titles()).toEqual(["Practice quiz"]);
  expect(await here()).toEqual(NOTHING);
  expect(screen.getByRole("heading", { name: "Your history" })).toHaveFocus();
  await user.click(screen.getByRole("link", { name: "Back to the start" }));
  expect(
    await screen.findByRole("link", { name: "Continue exam (2 of 2)" }),
  ).toBeVisible();
});

test("if it turns out that the session has ended, there's nothing to move", async () => {
  await finish("a");
  const { held, release } = hold();
  openAs(ADA, "/history", async (path, init) => {
    if (path === "/api/me") await held;
    return server.fetch(path, init);
  });
  await button("Move it into your account");
  server.signedIn = null;
  release();

  // Now it's the browser's own history.
  await waitFor(() => expect(titles()).toEqual(["Practice quiz"]));
  expect(screen.queryByText(/only in this browser\./)).toBeNull();
});

test("if it turns out that somebody else is signed in, they are asked", async () => {
  const user = userEvent.setup();
  await finish("a");
  openAs(ADA);
  await user.click(await button("No, leave it here"));

  openAs(ADA, "/", async (path, init) => {
    if (path === "/api/me") server.signedIn = BOB;
    return server.fetch(path, init);
  });
  await button("Yes, move it");
});

test("without anything to move, or without an account, nobody is asked", async () => {
  const check = async (account: Account | null) => {
    openAs(account);
    await button("Start quiz");
    await everythingLoaded();
    expect(dialog()).toBeNull();
    openAs(account, "/history");
    await screen.findByRole("heading", { name: "Your history" });
    await everythingLoaded();
    expect(screen.queryByText(/only in this browser\./)).toBeNull();
  };
  await check(ADA);
  await finish("a");
  await check(null);
});

test("if the server doesn't answer, the page says so, and moves the rest the next time", async () => {
  const user = userEvent.setup();
  const connection = network();
  await finish("a", "practice", "2026-12-16T22:00:00.000Z");
  await finish("b", "exam", "2026-12-16T23:00:00.000Z");
  await finish("c", "practice", "2026-12-17T01:00:00.000Z");
  openAs(ADA, "/", async (path, init) => {
    const response = await connection.fetch(path, init);
    if (server.quizzes.size === 1) connection.isOn = false;
    return response;
  });
  await user.click(await button("Yes, move them"));

  expect(await screen.findByText(FAILED)).toBeVisible();
  expect(
    screen.getByText("There are 2 finished quizzes with a gold star."),
  ).toBeVisible();
  expect((await here()).finished).toEqual(["b", "c"]);
  // What has moved is there already.
  expect(links()).toEqual(["Your history", "Your progress", "Sign out"]);

  connection.isOn = true;
  await user.click(await button("Yes, move them"));
  await waitFor(() => expect(dialog()).toBeNull());
  expect([...server.quizzes.keys()]).toEqual(["a", "b", "c"]);
  expect(await here()).toEqual(NOTHING);
});

test("on the history page, it says so too", async () => {
  const user = userEvent.setup();
  const connection = network();
  await finish("a");
  await finish("b");
  openAs(ADA, "/history", connection.fetch);
  const move = await button("Move them into your account");
  await everythingLoaded();
  connection.isOn = false;

  await user.click(move);
  expect(await screen.findByText(FAILED)).toBeVisible();
  expect(screen.getByText("2 quizzes are only in this browser.")).toBeVisible();

  connection.isOn = true;
  await user.click(move);
  await waitFor(() => expect(titles()).toHaveLength(2));
  expect(screen.queryByText(FAILED)).toBeNull();
});

test("if the account gets full, both pages say that, and the rest can move once the history is cleared", async () => {
  const user = userEvent.setup();
  await finish("a");
  await finish("b", "exam", "2026-12-18T10:00:00.000Z");
  server.room = 3; // Each takes two.
  openAs(ADA);
  await user.click(await button("Yes, move them"));

  const FULL = "Your account is full. Clear your history to save more quizzes.";
  await button("Yes, move it");
  expect(within(dialog()!).getByRole("alert")).toHaveTextContent(FULL);
  expect((await here()).finished).toEqual(["b"]);

  await user.click(await button("No, leave it here"));
  await user.click(screen.getByRole("link", { name: "Your history" }));
  const move = await button("Move it into your account");
  await user.click(move);
  await waitFor(() => expect(move).toHaveAttribute("aria-disabled", "false"));
  // Only this, and not "Moving it didn't work" as well.
  const alerts = screen.getAllByRole("alert");
  expect(alerts.map(({ textContent }) => textContent)).toEqual([FULL]);

  await user.click(await button("Clear history"));
  await user.click(await button("Yes, clear it"));
  await waitFor(() => expect(titles()).toEqual([]));
  expect(screen.queryByRole("alert")).toBeNull();
  await user.click(await button("Move it into your account"));
  await waitFor(() => expect(titles()).toEqual(["Exam: all topics"]));
  expect([...server.quizzes.keys()]).toEqual(["b"]);
});

test("the stars are there even if the account can't be loaded again", async () => {
  const user = userEvent.setup();
  const connection = network();
  await finish("a star", "exam");
  openAs(ADA, "/", async (path, init) => {
    if (init?.method !== "POST") return connection.fetch(path, init);
    connection.isOn = false; // It arrives, and after it nothing works any more.
    return server.fetch(path, init);
  });
  await button("Yes, move it");
  await everythingLoaded();

  await user.click(await button("Yes, move it"));

  await waitFor(() => expect(dialog()).toBeNull());
  expect(links()).toEqual(["Your history", "Your progress", "Sign out"]);
  await user.click(screen.getByRole("radio", { name: /^Exam Mode/ }));
  expect(document.querySelector(".star-count")).toHaveTextContent("1 of 1");
});

/** Each quiz takes until the test calls `release`. */
function openWithSlowServer(address: string) {
  const { held, release } = hold();
  openAs(ADA, address, async (path, init) => {
    if (init?.method === "POST") await held;
    return server.fetch(path, init);
  });
  return release;
}

test("while they move, the dialog says how many are left, and stays until the account has been loaded again", async () => {
  const user = userEvent.setup();
  await finish("a");
  await finish("b", "exam", "2026-12-18T10:00:00.000Z");
  const [second, load] = [hold(), hold()];
  openAs(ADA, "/", async (path, init) => {
    if (init?.method === "POST" && server.quizzes.size === 1) await second.held;
    if (server.quizzes.size === 2) await load.held;
    return server.fetch(path, init);
  });
  await user.click(await button("Yes, move them"));

  expect(await button("Moving them… 1 left")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  // As before, or a star would seem to get lost.
  const sentence = "There are 2 finished quizzes with a gold star.";
  expect(screen.getByText(sentence)).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();

  second.release();
  await button("Moving them…");
  expect(screen.getByText(sentence)).toBeVisible();

  load.release();
  await waitFor(() => expect(dialog()).toBeNull());
});

test("a No while they are moving keeps the rest here", async () => {
  const user = userEvent.setup();
  await finish("a");
  await finish("b");
  const release = openWithSlowServer("/");
  await user.click(await button("Yes, move them"));
  await user.click(await button("Moving them… 2 left")); // Nothing more happens.

  await user.click(await button("No, leave them here"));
  expect(dialog()).toBeNull();
  release();

  await waitFor(() => expect([...server.quizzes.keys()]).toEqual(["a"]));
  await everythingLoaded();
  expect((await here()).finished).toEqual(["b"]);
  expect(server.requests.filter((r) => r === "POST /attempts")).toHaveLength(1);
});

test("an answer that another tab gives while the quiz moves isn't lost", async () => {
  const user = userEvent.setup();
  await writeQuiz(null, quiz("practice", 0, "open"));
  const release = openWithSlowServer("/");
  await user.click(await button("Yes, move it"));
  await button("Moving it…");
  await writeQuiz(null, quiz("practice", 1, "open"));
  release();

  // The account has the quiz now, but not the answer. So there's still something to move.
  await user.click(await button("Yes, move it"));
  await waitFor(() => expect(dialog()).toBeNull());
  expect(givenAnswers(server.quizzes.get("open")!)).toEqual([[0]]);
  expect(await here()).toEqual(NOTHING);
});

test("they go on moving while the visitor looks at other pages, and nobody asks about it there", async () => {
  const user = userEvent.setup();
  await finish("a");
  await finish("b");
  const release = openWithSlowServer("/history");
  await user.click(await button("Move them into your account"));
  expect(await button("Moving them… 2 left")).toHaveAttribute(
    "aria-disabled",
    "true",
  );

  await user.click(screen.getByRole("link", { name: "Back to the start" }));
  await button("Start quiz");
  expect(dialog()).toBeNull();
  await user.click(screen.getByRole("link", { name: "Your history" }));
  expect(
    await screen.findByText("2 quizzes are only in this browser."),
  ).toBeVisible();
  await user.click(await button("Moving them… 2 left"));
  release();

  await waitFor(() => expect(screen.queryByText(/only in this/)).toBeNull());
  expect(titles()).toHaveLength(2);
  expect(server.requests.filter((r) => r === "POST /attempts")).toHaveLength(2);
});

test("quizzes that somebody takes later without signing in are asked about too", async () => {
  const user = userEvent.setup();
  await finish("a");
  openAs(ADA);
  await user.click(await button("Yes, move it"));
  await waitFor(() => expect(dialog()).toBeNull());

  await finish("b");
  openAs(ADA);
  await user.click(await button("No, leave it here"));

  // Whoever moves them after all has changed their mind.
  openAs(ADA, "/history");
  await user.click(await button("Move it into your account"));
  await waitFor(() => expect(titles()).toHaveLength(2));
  await finish("c");
  openAs(ADA);
  await button("Yes, move it");
});

/** One from each earlier version of the app ("The attempt format" in plan/spec/history.md). */
function oldAttempts(): Attempt[] {
  const old = { topics: [], order: "by_topic", length: null } as const;
  return [
    ["before 5G", "practice", old, [true, false], false],
    ["before 5K", "practice", old, [false, true]],
    [
      "before 5I",
      "practice",
      { ...old, topics: [["Course"]], tags: [] },
      [true, true],
    ],
    ["before 5AK", "exam", null, [true, false]],
    ["before 5G and 5AK", "exam", null, [true, true], false],
    ["now", "practice", { ...old, tags: [], only: "missed" }, [false, true]],
  ].map((row, i) => {
    const [id, mode, settings, right, hasOrder = true] = row as [
      string,
      QuizMode,
      Attempt["settings"],
      boolean[],
      boolean?,
    ];
    return {
      id,
      mode,
      settings,
      bank_version: "a",
      started_at: `2026-12-1${i}T10:00:00.000Z`,
      finished_at: `2026-12-1${i}T10:05:00.000Z`,
      answers: right.map((correct, j) => ({
        question_id: bank.questions[j].id,
        revision_id: bank.questions[j].revision_id,
        ...(hasOrder && { choice_order: [1, 0] }),
        selected: [correct ? 0 : 1],
        correct,
      })),
    };
  });
}

test("quizzes from every earlier version move as they are, and so do the stars, the progress and the missed questions", async () => {
  const user = userEvent.setup();
  const old = oldAttempts();
  for (const attempt of old) await saveAttempt(null, attempt, bank.questions);
  const read = async (owner: string | null) => {
    const attempts = (await readAttempts(owner))!;
    return {
      stars: bestExams(bank, attempts),
      progress: knownOverTime(bank.questions, attempts),
      missed: missedQuestions(bank.questions, attempts).map(({ id }) => id),
      results: await Promise.all(old.map(({ id }) => readAttempt(owner, id))),
    };
  };
  const before = await read(null);
  expect(before.stars.stars).toBe(1);
  expect(before.missed).toEqual(["one"]);
  expect(before.results).not.toContain(null);

  openAs(ADA);
  await user.click(await button("Yes, move them"));
  await waitFor(() => expect(dialog()).toBeNull());

  expect(await read(ADA.id)).toEqual(before);
  expect(await here()).toEqual(NOTHING);
});
