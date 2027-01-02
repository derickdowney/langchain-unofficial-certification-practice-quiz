// A quiz that goes on on another device. That device is only its changes to the account on the fake server here.
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import {
  ADA,
  bank,
  everythingLoaded,
  hold,
  openSite,
  server,
  startEachTestAfresh,
} from "@/app/test-helpers";
import {
  startQuiz,
  toAccountQuiz,
  type Quiz,
} from "@/features/take_quiz/logic";
import {
  readQuiz,
  takeFromAccount,
  writeQuiz,
} from "@/features/take_quiz/store";
import { inTurn } from "@/shared/account/send";
import { saveAccount } from "@/shared/account/store";
import { givenAnswers } from "@/shared/attempts/attempt";
import { withDatabase } from "@/shared/database";
import type { QuestionBank } from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS, type QuizMode } from "@/shared/quiz_settings";
import { recordAction } from "@/shared/telemetry";

vi.mock("@/shared/telemetry");

startEachTestAfresh();

beforeEach(() => {
  saveAccount(ADA);
  server.signedIn = ADA;
  server.bank = fiveQuestions;
  vi.mocked(recordAction).mockClear();
});

/** "True" (0) is the right answer to all of them. The first one is about the course's last topic. */
const fiveQuestions: QuestionBank = {
  ...bank,
  topics: [["Course"], ["Course", "Tools"], ["Course", "MCP"]],
  questions: ["one", "two", "three", "four", "five"].map((id, i) => ({
    ...bank.questions[0],
    id,
    topic: ["Course", i === 0 ? "MCP" : "Tools"],
    revision_id: i + 1,
    prompt: `Is ${id} a number?`,
  })),
};

/** A quiz of all five questions with these answers, at the first one without. It started at this minute. */
function quiz(id: string, minute: number, ...answers: number[][]): Quiz {
  const mode: QuizMode = id.startsWith("exam") ? "exam" : "practice";
  const { questions } = fiveQuestions;
  const settings = DEFAULT_SETTINGS;
  const request = { mode, bank: fiveQuestions, settings, questions };
  return {
    ...startQuiz(id, `2026-12-16T21:${minute}:00.000Z`, request),
    answers,
    position: answers.length,
    ...(answers.length === 5 && { finishedAt: "2026-12-16T21:59:00.000Z" }),
  };
}

/** The other device has done this. */
function elsewhere(...quizzes: Quiz[]) {
  for (const other of quizzes) {
    server.quizzes.set(other.id, toAccountQuiz(other));
  }
}

/** This browser has the quiz, and so does the account. */
async function here(own: Quiz) {
  await writeQuiz(ADA.id, own);
  await withDatabase(ADA.id, async (db) => {
    await db.clear("unsent");
    await db.put("loaded", true, "attempts");
  });
  elsewhere(own);
}

/**
 * Waits until the visitor's last step is saved and sent. If it brought news, the account has also been loaded
 * again.
 */
async function everythingSent() {
  await act(async () => {
    await readQuiz(ADA.id, "practice"); // It waits for the last write.
    await inTurn(async () => {});
  });
  await everythingLoaded();
}

const offers = () =>
  screen
    .queryAllByRole("link", { name: /^Continue/ })
    .map((link) => link.textContent);
const inAccount = (id: string) => {
  const saved = server.quizzes.get(id);
  return saved && givenAnswers(saved);
};
const heading = (name: string) => screen.findByRole("heading", { name });
const answer = (name: "True" | "False") => screen.getByRole("button", { name });
const next = () => screen.getByRole("button", { name: "Next question" });
const notice = () => screen.queryByRole("alert")?.textContent;
const recorded = () => vi.mocked(recordAction).mock.calls.map(([name]) => name);
const ANSWERED = (number: number) =>
  `An answer was already submitted for question ${number} on another device.`;
const REPLACED =
  "You started this quiz on another device. It replaced the one that was open here.";

test("the start page offers what was begun on another device, and it goes on at the same place", async () => {
  const user = userEvent.setup();
  elsewhere(quiz("exam", 10, [0], [1]), quiz("practice", 20, [1], [0], [0]));
  openSite("/");
  await everythingLoaded();
  expect(offers()).toEqual([
    "Continue exam (3 of 5)",
    "Continue practice quiz (4 of 5)",
  ]);

  await user.click(screen.getByRole("link", { name: /^Continue practice/ }));
  expect(await heading("Question 4 of 5")).toBeVisible();
  expect(screen.getByText("Is four a number?")).toBeVisible();
  expect(notice()).toBeUndefined();
  await user.click(answer("True"));
  await everythingSent();
  expect(inAccount("practice")).toEqual([[1], [0], [0], [0]]);

  // It is this browser's quiz now, also without the server.
  openSite("/exam", () => new Response(null, { status: 503 }));
  expect(await heading("Question 3 of 5")).toBeVisible();
});

test("of two quizzes in the same mode, a new device gets the one that was started last", async () => {
  elsewhere(
    quiz("practice", 10, [0]),
    quiz("practice of now", 30, [0], [0], [0]),
    quiz("practice of before", 20, [0], [0]),
  );
  openSite("/");
  await everythingLoaded();
  expect(offers()).toEqual(["Continue practice quiz (4 of 5)"]);
});

test("an exam from another device has its topics in the results", async () => {
  const user = userEvent.setup();
  elsewhere(quiz("exam", 10, [0], [0], [0], [1]));
  openSite("/");
  await everythingLoaded();

  await user.click(screen.getByRole("link", { name: /^Continue/ }));
  await user.click(await screen.findByRole("button", { name: "True" }));
  await user.click(screen.getByRole("button", { name: "See results" }));

  const scores = screen.getByRole("table", { name: "Score per Topic" });
  expect(scores).toHaveTextContent(/Tools3 of 4.*MCP1 of 1/); // In the course's order.
});

const LOADING = "Loading your quizzes…";
/** Where the unfinished quizzes are, with nothing below them moving. Its height is a matter of the styles. */
const place = () => document.querySelector(".unfinished-quizzes");

test("until a new device has the account's quizzes, the start page keeps a place for them, and says so", async () => {
  elsewhere(quiz("practice", 20, [1]));
  const { held, release } = hold();
  openSite("/", async (path, init) => {
    if (path === "/api/attempts") await held;
    return server.fetch(path, init);
  });
  expect(await screen.findByText(LOADING)).toBeVisible();
  expect(screen.getByRole("button", { name: "Start quiz" })).toBeEnabled();

  release();
  await screen.findByRole("link", { name: /^Continue/ });
  expect(screen.queryByText(LOADING)).not.toBeInTheDocument();

  // The next time, it's all here from the start. And without any quiz, its place stays.
  server.quizzes.clear();
  openSite("/");
  expect(await screen.findByRole("link", { name: /^Continue/ })).toBeVisible();
  expect(screen.queryByText(LOADING)).not.toBeInTheDocument();
  await everythingLoaded();
  expect(place()).toBeEmptyDOMElement();
});

test("next to a quiz that is here already, the first load says nothing", async () => {
  await writeQuiz(ADA.id, quiz("practice", 20, [1]));
  const { held } = hold();
  let isLoading = false;
  openSite("/", async (path, init) => {
    if (path === "/api/attempts") {
      isLoading = true;
      await held;
    }
    return server.fetch(path, init);
  });
  await waitFor(() => expect(isLoading).toBe(true));
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

  expect(screen.getByRole("link", { name: /^Continue/ })).toBeVisible();
  expect(screen.queryByText(LOADING)).not.toBeInTheDocument();
});

test("if the first load fails, the start page doesn't go on waiting", async () => {
  openSite("/", (path, init) =>
    path === "/api/attempts"
      ? new Response(null, { status: 503 })
      : server.fetch(path, init),
  );
  await screen.findByRole("button", { name: "Start quiz" });
  await everythingLoaded();

  expect(screen.queryByText(LOADING)).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Your history" })).toBeVisible();
});

test("without an account, the start page has the same place, from the start", async () => {
  saveAccount(null);
  server.signedIn = null;
  openSite("/");
  expect(screen.getByText("Loading the questions…")).toBeVisible();
  expect(place()).toBeEmptyDOMElement();
  await screen.findByRole("button", { name: "Start quiz" });
  await everythingLoaded();
  expect(place()).toBeEmptyDOMElement();

  await writeQuiz(null, quiz("practice", 10, [0]));
  openSite("/");
  const link = await screen.findByRole("link", { name: /^Continue/ });
  expect(place()).toContainElement(link);
});

test("a quiz keeps the questions that it began with, whatever has become of them", async () => {
  const user = userEvent.setup();
  elsewhere(quiz("practice", 10, [0]));
  server.questions = fiveQuestions.questions;
  const [, two, , four] = fiveQuestions.questions;
  // In the meantime, the second one has got a new wording, and the fourth one is gone.
  const changed = { ...two, revision_id: 12, prompt: "Is 2 a number?" };
  server.bank = {
    ...fiveQuestions,
    version: "b",
    questions: fiveQuestions.questions
      .filter((question) => question !== four)
      .map((question) => (question === two ? changed : question)),
  };
  openSite("/");
  await everythingLoaded();

  await user.click(screen.getByRole("link", { name: /^Continue/ }));
  for (const [i, { prompt }] of fiveQuestions.questions.entries()) {
    if (i === 0) continue;
    expect(await heading(`Question ${i + 1} of 5`)).toBeVisible();
    expect(screen.getByText(prompt)).toBeVisible();
    await user.click(answer("True"));
    if (i < 4) await user.click(next());
  }
  await user.click(screen.getByRole("button", { name: "See results" }));
  expect(screen.getByText("Your score: 100%")).toBeVisible();
});

test("a page that is behind learns it with its next answer, and goes on from there", async () => {
  const user = userEvent.setup();
  await here(quiz("practice", 10, [0]));
  openSite("/quiz");
  await everythingLoaded();
  elsewhere(quiz("practice", 10, [0], [1], [0]));

  await user.click(answer("True"));

  expect(await heading("Question 4 of 5")).toBeVisible();
  expect(notice()).toBe(ANSWERED(2));
  expect(await readQuiz(ADA.id, "practice")).toMatchObject({
    answers: [[0], [1], [0]],
    position: 3,
  });

  // From here on, its answers count again.
  await user.click(answer("False"));
  await everythingSent();
  expect(notice()).toBe(ANSWERED(2));
  expect(inAccount("practice")).toEqual([[0], [1], [0], [1]]);
  await user.click(next());
  expect(await heading("Question 5 of 5")).toBeVisible();
  expect(notice()).toBeUndefined();
});

test("if the question is still on the screen, it shows the answer that was first", async () => {
  const user = userEvent.setup();
  await here(quiz("practice", 10, [0]));
  openSite("/quiz");
  await everythingLoaded();
  elsewhere(quiz("practice", 10, [0], [1]));

  await user.click(answer("True"));
  expect(await screen.findByRole("alert")).toHaveTextContent(ANSWERED(2));

  expect(screen.getByText("Question 2 of 5")).toBeVisible();
  expect(
    screen.getByRole("button", { name: "False Your answer: incorrect" }),
  ).toBeVisible();
});

test("the same answer on both devices needs no words", async () => {
  const user = userEvent.setup();
  await here(quiz("practice", 10, [0]));
  openSite("/quiz");
  await everythingLoaded();
  elsewhere(quiz("practice", 10, [0], [1]));
  server.requests.length = 0;

  await user.click(answer("False"));
  await everythingSent();

  expect(notice()).toBeUndefined();
  expect(server.requests).toEqual(["POST /attempts/practice/answers"]);
});

test("an answer that comes back late takes nothing away from the visitor, who has gone on", async () => {
  const user = userEvent.setup();
  await here(quiz("practice", 10));
  const { held, release } = hold();
  openSite("/quiz", async (path, init) => {
    const response = await server.fetch(path, init);
    if (path.endsWith("/answers")) await held;
    return response;
  });
  await everythingLoaded();
  elsewhere(quiz("practice", 10, [1]));

  await user.click(answer("True"));
  await user.click(next());
  await user.click(answer("False"));
  await user.click(next());
  await user.click(answer("True"));
  expect(screen.getByText("Question 3 of 5")).toBeVisible();
  expect(notice()).toBeUndefined();
  release();

  expect(await screen.findByRole("alert")).toHaveTextContent(ANSWERED(1));
  expect(screen.getByText("Question 3 of 5")).toBeVisible();
  await everythingSent();
  // Both replies had something new. But the load after the first one was still waiting for its turn then.
  const loads = server.requests.filter((name) => name === "GET /attempts");
  expect(loads).toHaveLength(2);
  const answers = [[1], [1], [0]];
  expect(inAccount("practice")).toEqual(answers);
  expect(await readQuiz(ADA.id, "practice")).toMatchObject({
    answers,
    position: 2,
  });
});

test("a quiz that was finished on another device shows its results after the next answer, and is in the history", async () => {
  const user = userEvent.setup();
  await here(quiz("practice", 10, [0]));
  openSite("/quiz");
  await everythingLoaded();
  elsewhere(quiz("practice", 10, [0], [1], [0], [0], [0]));

  await user.click(answer("True"));

  expect(await screen.findByText("Your score: 80%")).toBeVisible();
  expect(notice()).toBe(ANSWERED(2));
  // The other device has recorded that.
  expect(recorded()).toEqual(["quiz.answer"]);

  await user.click(screen.getByRole("link", { name: "Back to the start" }));
  await user.click(await screen.findByRole("link", { name: "Your history" }));
  expect(await screen.findAllByRole("listitem")).toHaveLength(1);
});

test("a new quiz from another device takes the place of this one after the next answer", async () => {
  const user = userEvent.setup();
  await here(quiz("practice", 10, [0]));
  openSite("/quiz");
  await everythingLoaded();
  server.quizzes.clear(); // Starting the new one has deleted this one.
  elsewhere(quiz("practice of now", 20, [0], [0]));

  await user.click(answer("True"));

  expect(await heading("Question 3 of 5")).toBeVisible();
  expect(notice()).toBe(REPLACED);
  await everythingSent();
  expect([...server.quizzes.keys()]).toEqual(["practice of now"]);
  expect((await readQuiz(ADA.id, "practice"))?.id).toBe("practice of now");
});

test("a quiz that was only deleted goes on where it's still open, and the account gets all of it again", async () => {
  const user = userEvent.setup();
  await here(quiz("practice", 10, [0]));
  openSite("/quiz");
  await everythingLoaded();
  server.quizzes.clear();

  await user.click(answer("True"));
  await everythingSent();

  expect(notice()).toBeUndefined();
  expect(inAccount("practice")).toEqual([[0], [0]]);
});

test("opening the site brings the page up to date, and says why", async () => {
  await here(quiz("practice", 10, [0]));
  elsewhere(quiz("practice", 10, [0], [0]));
  openSite("/quiz");
  expect(await heading("Question 2 of 5")).toBeVisible();
  expect(await heading("Question 3 of 5")).toBeVisible();
  expect(notice()).toBe(ANSWERED(2));

  // On the start page, the new place says enough. And the quiz has nothing left to tell when it's opened.
  elsewhere(quiz("practice", 10, [0], [0], [0]));
  openSite("/");
  await everythingLoaded();
  expect(offers()).toEqual(["Continue practice quiz (4 of 5)"]);
  await userEvent.click(screen.getByRole("link", { name: /^Continue/ }));
  expect(await heading("Question 4 of 5")).toBeVisible();
  expect(notice()).toBeUndefined();
});

test("a quiz that another tab starts and sends while the account is asked isn't taken for a deleted one", async () => {
  const { held, release } = hold();
  openSite("/", async (path, init) => {
    const response = await server.fetch(path, init);
    if (path === "/api/attempts") await held;
    return response;
  });
  await waitFor(() => expect(server.requests).toContain("GET /attempts"));
  const started = quiz("practice", 10, [0]);
  await takeFromAccount(ADA.id, "practice", () => started); // Without a note, so it's sent.

  release();
  await everythingLoaded();

  expect(await readQuiz(ADA.id, "practice")).toEqual(started);
});

test("a quiz that was finished or deleted on another device isn't offered any more", async () => {
  await here(quiz("practice", 10, [0]));
  await here(quiz("exam", 10, [0]));
  server.quizzes.delete("practice");
  elsewhere(quiz("exam", 10, [0], [0], [0], [0], [0]));

  openSite("/");
  await waitFor(() => expect(offers()).toHaveLength(2));
  await everythingLoaded();

  expect(offers()).toEqual([]);
  expect(screen.getByRole("link", { name: "Your history" })).toBeVisible();
  // Where one of them was open, there's nothing to go on with.
  await here(quiz("practice", 10, [0]));
  server.quizzes.delete("practice");
  openSite("/quiz");
  expect(await heading("Question 2 of 5")).toBeVisible();
  expect(
    await screen.findByRole("button", { name: "Start quiz" }),
  ).toBeVisible();
});

test.each([
  ["later", 30],
  ["earlier", 10],
])(
  "the results on the screen stay, and a quiz that began %s on another device comes after them",
  async (_, minute) => {
    const user = userEvent.setup();
    await here(quiz("practice", 20, [0], [0], [0], [0]));
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    openSite("/quiz", async (path, init) => {
      if (path === "/api/attempts") await held;
      return server.fetch(path, init);
    });
    expect(await heading("Question 5 of 5")).toBeVisible();
    await user.click(answer("True"));
    await user.click(screen.getByRole("button", { name: "See results" }));
    expect(screen.getByText("Your score: 100%")).toBeVisible();
    elsewhere(quiz("practice of the other device", minute, [0]));

    release();
    await everythingSent();

    expect(screen.getByText("Your score: 100%")).toBeVisible();
    expect(notice()).toBeUndefined();
    await user.click(screen.getByRole("link", { name: "Back to the start" }));
    await waitFor(() =>
      expect(offers()).toEqual(["Continue practice quiz (2 of 5)"]),
    );
  },
);

test("two quizzes that began without knowing of each other are offered one after the other", async () => {
  const user = userEvent.setup();
  await here(quiz("practice", 20, [0], [0], [0], [0]));
  elsewhere(quiz("practice of before", 10, [0], [0]));
  openSite("/");
  await everythingLoaded();
  expect(offers()).toEqual(["Continue practice quiz (5 of 5)"]);

  await user.click(screen.getByRole("link", { name: /^Continue/ }));
  await user.click(await screen.findByRole("button", { name: "True" }));
  await user.click(screen.getByRole("button", { name: "See results" }));
  await everythingSent();
  openSite("/");
  await everythingLoaded();

  expect(offers()).toEqual(["Continue practice quiz (3 of 5)"]);
  expect(inAccount("practice of before")).toEqual([[0], [0]]);
});

test("a new quiz takes the place of the old one in the account too, after a yes", async () => {
  const user = userEvent.setup();
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(true);
  await here(quiz("practice", 10, [0]));
  openSite("/");
  await everythingLoaded();

  await user.click(screen.getByRole("button", { name: "Start quiz" }));
  expect(await heading("Question 1 of 5")).toBeVisible();
  await everythingSent();

  expect(confirm).toHaveBeenCalledOnce();
  const [id] = server.quizzes.keys();
  expect(id).toBe((await readQuiz(ADA.id, "practice"))?.id);
  expect(server.quizzes.size).toBe(1);
});

test("a new quiz asks nothing if the old one has no answer here, but those of another device aren't lost", async () => {
  const user = userEvent.setup();
  const confirm = vi.spyOn(window, "confirm");
  confirm.mockClear();
  await here(quiz("practice", 10));
  openSite("/");
  await everythingLoaded();
  elsewhere(quiz("practice", 10, [0], [0]));

  await user.click(screen.getByRole("button", { name: "Start quiz" }));
  expect(await heading("Question 1 of 5")).toBeVisible();
  await everythingSent();

  expect(confirm).not.toHaveBeenCalled();
  expect(server.quizzes.size).toBe(2);
  expect(inAccount("practice")).toEqual([[0], [0]]);
});

test("without a network, the quiz goes on, and later both devices' answers fill what is empty", async () => {
  const user = userEvent.setup();
  await here(quiz("practice", 10, [0]));
  let isDown = true;
  openSite("/quiz", (path, init) =>
    isDown
      ? Promise.reject(new TypeError("offline"))
      : server.fetch(path, init),
  );
  expect(await heading("Question 2 of 5")).toBeVisible();
  for (const name of ["True", "False"] as const) {
    await user.click(answer(name));
    await user.click(next());
  }
  elsewhere(quiz("practice", 10, [0], [1]));
  expect(await heading("Question 4 of 5")).toBeVisible();

  isDown = false;
  await user.click(answer("True"));
  await everythingSent();

  expect(inAccount("practice")).toEqual([[0], [1], [1], [0]]);
});
