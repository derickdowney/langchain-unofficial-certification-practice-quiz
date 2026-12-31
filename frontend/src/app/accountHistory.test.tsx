// How the pages get the history of an account, and what they say until they have it, or once the account is full.
import { focusManager, onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test, vi } from "vitest";
import {
  ADA,
  everythingLoaded,
  hold,
  openSite,
  quiz,
  saveFinishedQuiz,
  server,
  startEachTestAfresh,
  TIME,
} from "@/app/test-helpers";
import { toAttempt } from "@/features/take_quiz/logic";
import { writeQuiz } from "@/features/take_quiz/store";
import { saveAccount } from "@/shared/account/store";
import { withDatabase } from "@/shared/database";

startEachTestAfresh();

const LOADING = "Loading your history…";
const FAILED = "Your history couldn't be loaded.";

beforeEach(() => {
  saveAccount(ADA);
  server.signedIn = ADA;
});

/** The account has a quiz from another device. This browser doesn't know it yet. */
function takeQuizElsewhere() {
  const attempt = toAttempt(quiz("exam", 2, "elsewhere"), TIME);
  server.quizzes.set(attempt.id, attempt);
}

/** Opens a page. Requests to this address wait, until the test calls what this gives back. */
function openWithSlowServer(address: string, slow = "/api/attempts") {
  const { held, release } = hold();
  openSite(address, async (path, init) => {
    if (path.startsWith(slow)) await held;
    return server.fetch(path, init);
  });
  return release;
}

/** Takes a quiz from the start page to its results, with the right answers. */
async function takeQuiz(user: UserEvent) {
  await user.click(await screen.findByRole("button", { name: "Start quiz" }));
  await user.click(await screen.findByRole("button", { name: "True" }));
  await user.click(screen.getByRole("button", { name: "Next question" }));
  await user.click(screen.getByRole("button", { name: "True" }));
  await user.click(screen.getByRole("button", { name: "See results" }));
  expect(screen.getByText("Your score: 100%")).toBeVisible();
}

/** The finished quizzes that this browser has. */
const saved = () => withDatabase(ADA.id, (db) => db.getAll("attempts"));

/** What each page says about that quiz. */
const PAGES = [
  ["/history", "100%"],
  ["/history/elsewhere", "Your score: 100%"],
  ["/progress", "You know 2 of 2 questions"],
];

test.each(PAGES)(
  "on a new device, %s waits for the account's quizzes",
  async (address, there) => {
    takeQuizElsewhere();
    const release = openWithSlowServer(address);
    expect(await screen.findByText(LOADING)).toBeVisible();
    expect(screen.queryByText(there)).not.toBeInTheDocument();
    expect(screen.queryByText("Your history is empty.")).toBeNull();

    release();

    expect(await screen.findByText(there)).toBeVisible();
    expect(screen.queryByText(LOADING)).not.toBeInTheDocument();
  },
);

test("the start page waits for nothing, and leads to the history as soon as there is one", async () => {
  takeQuizElsewhere();
  const release = openWithSlowServer("/");
  expect(await screen.findByRole("button", { name: "Sign out" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Start quiz" })).toBeVisible();
  expect(screen.queryByRole("link", { name: "Your history" })).toBeNull();

  release();

  expect(
    await screen.findByRole("link", { name: "Your history" }),
  ).toBeVisible();
});

test.each(PAGES)(
  "if the first load fails, %s says so, and can try again",
  async (address, there) => {
    const user = userEvent.setup();
    takeQuizElsewhere();
    let answer: (response?: Response) => void = () => {};
    openSite(address, async (path, init) => {
      if (path !== "/api/attempts") return server.fetch(path, init);
      const response = await new Promise((resolve) => (answer = resolve));
      return (response as Response) ?? server.fetch(path, init);
    });
    await screen.findByText(LOADING);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
    answer(new Response(null, { status: 503 }));
    expect(await screen.findByText(FAILED)).toBeVisible();
    expect(screen.queryByText("Your history is empty.")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(LOADING)).toBeVisible();
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(4));
    answer();

    expect(await screen.findByText(there)).toBeVisible();
  },
);

test("the history is loaded once for each page load, whatever the visitor opens", async () => {
  const user = userEvent.setup();
  await saveFinishedQuiz(ADA.id);
  takeQuizElsewhere();
  openSite("/");
  await user.click(await screen.findByRole("link", { name: "Your history" }));
  await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(2));
  expect(
    screen.getByText("Kept in your account, ada@example.com."),
  ).toBeVisible();
  await user.click(screen.getByRole("link", { name: "Back to the start" }));
  await user.click(await screen.findByRole("link", { name: "Your progress" }));

  // The visitor comes back to the tab, and then the network comes back.
  await act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  focusManager.setFocused(undefined);
  await everythingLoaded();
  expect(server.requests.toSorted()).toEqual([
    "GET /attempts",
    "GET /me",
    "GET /question-bank",
  ]);
});

test("if a later load fails, the pages have what was here, and say nothing", async () => {
  await saveFinishedQuiz(ADA.id);
  openSite("/history", (path, init) =>
    path === "/api/attempts"
      ? new Response(null, { status: 503 })
      : server.fetch(path, init),
  );
  expect(await screen.findByRole("listitem")).toBeVisible();
  await everythingLoaded();

  expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
  expect(screen.getByRole("listitem")).toBeVisible();
});

test("the account is asked only when the server has said who is signed in, and when the questions are here", async () => {
  takeQuizElsewhere();
  const asked = async () => {
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    return server.requests.filter((request) => !request.endsWith("/me"));
  };
  const sayWhoItIs = openWithSlowServer("/history", "/api/me");
  await screen.findByText(LOADING);
  expect(await asked()).toEqual(["GET /question-bank"]);
  sayWhoItIs();
  expect(await screen.findByRole("listitem")).toBeVisible();

  vi.stubGlobal("indexedDB", new IDBFactory()); // Another device.
  server.requests.length = 0;
  const giveQuestions = openWithSlowServer("/history", "/api/question-bank");
  await screen.findByText(LOADING);
  expect(await asked()).toEqual([]);
  giveQuestions();
  expect(await screen.findByRole("listitem")).toBeVisible();
  expect(await asked()).toEqual(["GET /question-bank", "GET /attempts"]);
});

test("a quiz doesn't wait for the server, and is in the account once that answers", async () => {
  const user = userEvent.setup();
  takeQuizElsewhere();
  const release = openWithSlowServer("/");
  await takeQuiz(user);
  await waitFor(async () => expect(await saved()).toHaveLength(1));
  const [quiz] = await saved();
  expect(server.quizzes.size).toBe(1);

  release();

  await waitFor(() => expect(server.quizzes.size).toBe(2));
  expect([...server.quizzes.values()][1]).toEqual(quiz);
  await waitFor(async () => expect(await saved()).toHaveLength(2));
  expect(await withDatabase(ADA.id, (db) => db.count("unsent"))).toBe(0);
});

test("the account gets each answer right after it was given, and when the last one was", async () => {
  const user = userEvent.setup();
  openSite("/");
  await screen.findByRole("button", { name: "Sign out" });
  await everythingLoaded();
  const inAccount = () => {
    const [quiz] = server.quizzes.values();
    return quiz?.answers.filter(({ selected }) => selected !== null).length;
  };

  await user.click(screen.getByRole("button", { name: "Start quiz" }));
  await waitFor(() => expect(inAccount()).toBe(0));
  await user.click(await screen.findByRole("button", { name: "True" }));
  await waitFor(() => expect(inAccount()).toBe(1));
  await user.click(screen.getByRole("button", { name: "Next question" }));
  await user.click(screen.getByRole("button", { name: "False" }));
  await waitFor(() => expect(inAccount()).toBe(2));

  // The visitor reads the explanation, and only then goes on.
  await new Promise((resolve) => setTimeout(resolve, 5));
  await user.click(screen.getByRole("button", { name: "See results" }));
  await waitFor(async () => expect(await saved()).toHaveLength(1));
  const [quiz] = server.quizzes.values();
  expect(await saved()).toMatchObject([{ finished_at: quiz.finished_at }]);
});

test("before an account's history is cleared, the question says that it's gone everywhere", async () => {
  const user = userEvent.setup();
  await saveFinishedQuiz(ADA.id);
  openSite("/history");
  await user.click(
    await screen.findByRole("button", { name: "Clear history" }),
  );

  expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
    /the questions you got wrong\. It will be gone on all your devices\.$/,
  );
});

test("clearing the history that the server can't do says so, and keeps all of it", async () => {
  const user = userEvent.setup();
  await saveFinishedQuiz(ADA.id);
  let isDown = true;
  openSite("/history", (path, init) =>
    isDown && init?.method === "DELETE"
      ? new Response(null, { status: 503 })
      : server.fetch(path, init),
  );
  const clear = async () => {
    await user.click(screen.getByRole("button", { name: "Clear history" }));
    await user.click(screen.getByRole("button", { name: "Yes, clear it" }));
  };
  await screen.findByRole("listitem");
  await clear();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Clearing your history didn't work. Please try again.",
  );
  expect(screen.getByRole("listitem")).toBeVisible();
  expect(server.quizzes.size).toBe(1);

  isDown = false;
  await clear();
  expect(await screen.findByText("Your history is empty.")).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(server.quizzes.size).toBe(0);
});

const FULL = "Your account is full. Clear your history to save more quizzes.";

test("if the account is full, the pages say so, and a new quiz is in this browser's history", async () => {
  const user = userEvent.setup();
  await saveFinishedQuiz(ADA.id);
  server.room = 3; // Each quiz takes two.
  openSite("/");
  await everythingLoaded();
  expect(screen.queryByRole("alert")).toBeNull(); // Nothing needs more room.
  await takeQuiz(user);
  await user.click(screen.getByRole("link", { name: "Back to the start" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(FULL);

  openSite("/history"); // A new page load finds it out again.
  expect(await screen.findByRole("alert")).toHaveTextContent(FULL);
  await everythingLoaded();
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  expect(server.quizzes.size).toBe(1);

  // Another device makes room. This page learns of it with the next quiz, and the one that has waited is saved too.
  server.quizzes.clear();
  server.room = 4;
  await user.click(screen.getByRole("link", { name: "Back to the start" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(FULL);
  await user.click(await screen.findByRole("button", { name: "Start quiz" }));
  await waitFor(() => expect(server.quizzes.size).toBe(2));
  await user.click(await screen.findByRole("button", { name: "True" }));
  act(() => window.history.back());
  await screen.findByRole("link", { name: /^Continue/ });
  expect(screen.queryByRole("alert")).toBeNull();
});

test("clearing the history of a full account makes room for the quiz in progress", async () => {
  const user = userEvent.setup();
  await saveFinishedQuiz(ADA.id);
  server.room = 3;
  await writeQuiz(ADA.id, quiz("exam", 1, "in progress"));
  openSite("/history");
  expect(await screen.findByRole("alert")).toHaveTextContent(FULL);

  await user.click(await screen.findByRole("button", { name: /^Clear/ }));
  await user.click(screen.getByRole("button", { name: "Yes, clear it" }));

  expect(await screen.findByText("Your history is empty.")).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
  const { answers } = server.quizzes.get("in progress")!;
  expect(answers.map(({ selected }) => selected)).toEqual([[0], null]);
  await user.click(screen.getByRole("link", { name: "Back to the start" }));
  await screen.findByRole("link", { name: "Continue exam (2 of 2)" });
  expect(screen.queryByRole("alert")).toBeNull();
});

test("without an account, nothing is asked or sent but what every visitor needs", async () => {
  const user = userEvent.setup();
  saveAccount(null);
  server.signedIn = null;
  await saveFinishedQuiz(null);
  openSite("/");
  await takeQuiz(user);
  await user.click(screen.getByRole("link", { name: "Back to the start" }));
  await user.click(await screen.findByRole("link", { name: "Your history" }));
  await user.click(
    await screen.findByRole("button", { name: "Clear history" }),
  );
  await user.click(screen.getByRole("button", { name: "Yes, clear it" }));
  await screen.findByText("Your history is empty.");

  expect(server.requests.toSorted()).toEqual(["GET /me", "GET /question-bank"]);
});
