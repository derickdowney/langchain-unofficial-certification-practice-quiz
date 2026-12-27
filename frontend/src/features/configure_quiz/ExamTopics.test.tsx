import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  FOUR,
  ONE,
  OPTIONS_LINE,
  attemptMissing,
  examLine,
  examMissing,
  group,
  ids,
  minigame,
  mode,
  most,
  openEverything,
  openExamTopics,
  renderPage,
  settings,
  start,
  status,
  stubBank,
  tag,
  taggedBank,
  ticked,
  topic,
} from "@/features/configure_quiz/test-helpers";
import { readAttempts } from "@/shared/attempts/store";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";

vi.mock(import("@/shared/attempts/store"), () => ({ readAttempts: vi.fn() }));

beforeEach(() => {
  vi.mocked(readAttempts).mockReset().mockResolvedValue([]);
  minigame.onStart.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

test("while the topics are closed, their line says what is chosen", async () => {
  const user = userEvent.setup();
  stubBank();
  renderPage();
  await settings();
  await openExamTopics(user);
  for (const [name, line] of [
    [/^Topic One/, "Exam topics: Topic One"],
    [/^Course B/, "Exam topics: 2 chosen"],
  ] as const) {
    await user.click(topic(name));
    expect(examLine().textContent).toBe("Exam topics"); // It's there to see.
    await user.click(examLine());
    expect(examLine().textContent).toBe(line);
    await user.click(examLine());
  }
});

test("an exam asks about topics of its own, and has no other options", async () => {
  const user = userEvent.setup();
  stubBank(taggedBank);
  vi.mocked(readAttempts).mockResolvedValue([attemptMissing("q1", "q3")]);
  const onStart = renderPage();
  await settings();
  expect(mode("Practice Mode")).toBeChecked();
  await openEverything(user);

  // Any of these would leave out questions of the exam.
  await user.click(topic(/^Only the ones I got wrong/));
  await user.click(tag(/^mcp/));
  await user.click(topic(/^Topic One/));
  await user.click(screen.getByRole("radio", { name: /^By topic/ }));
  await user.type(most(), "1");
  expect(status()).toHaveTextContent(/^1 question$/);
  await user.click(screen.getAllByLabelText("Module 1")[1]);

  await openExamTopics(user);
  expect(screen.queryByText(OPTIONS_LINE)).toBeNull();
  for (const name of ["Practice options", "Limit", "Order", "Tags", "Topics"]) {
    expect(screen.queryByRole("group", { name })).toBeNull();
  }
  expect(topic(/^Topic One/)).toBeVisible();
  expect(topic(/^Topic Four/)).not.toBeVisible(); // Closed in both modes.
  expect(ticked()).toEqual([]);

  await user.click(topic(/^Topic One/));
  await user.click(topic(/^Course B/));
  expect(status()).toHaveTextContent(/^3 questions$/);
  await user.click(start());
  const [request] = onStart.mock.lastCall ?? [];
  expect(request?.mode).toBe("exam");
  expect(request?.bank).toEqual(taggedBank);
  expect(request?.settings).toEqual({
    ...DEFAULT_SETTINGS,
    topics: [ONE, FOUR],
  });
  expect(ids(request)).toEqual(["q1", "q2", "q4"]);

  // Each mode still has its own choice, and the practice options are still open.
  await user.click(mode("Practice Mode"));
  expect(topic(/^Topic One/)).toBeVisible();
  expect(topic(/^Topic One/)).toBeChecked();
  expect(topic(/^Course B/)).not.toBeChecked();
  expect(status()).toHaveTextContent(/^1 question$/);
  await user.click(mode("Exam Mode"));
  expect(topic(/^Course B/)).toBeChecked();
  expect(status()).toHaveTextContent(/^3 questions$/);
});

test("an exam starts only once a topic is ticked", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  await openExamTopics(user);

  expect(status()).toHaveTextContent(/^Choose a topic$/);
  expect(start()).toBeDisabled();
  await user.click(start());
  await user.keyboard("{Enter}");
  topic(/^Topic Two/).focus(); // From here, the browser itself would send the form.
  await user.keyboard("{Enter}");
  expect(onStart).not.toHaveBeenCalled();

  await user.keyboard(" ");
  expect(status()).toHaveTextContent(/^1 question$/);
  await user.keyboard("{Enter}");
  expect(ids(onStart.mock.lastCall?.[0])).toEqual(["q3"]);

  await user.keyboard(" {Enter}");
  expect(status()).toHaveTextContent(/^Choose a topic$/);
  expect(onStart).toHaveBeenCalledOnce();
});

test("an exam of every topic asks every question, and is saved without a topic", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  await openExamTopics(user);

  await user.click(topic(/^Topic One/));
  await user.click(topic(/^Course A/)); // Half ticked, so this ticks the rest of it.
  await user.click(topic(/^Course B/));
  expect(ticked()).toEqual(screen.getAllByRole("checkbox"));
  expect(status()).toHaveTextContent(/^4 questions$/);

  await user.click(start());
  const [request] = onStart.mock.lastCall ?? [];
  expect(request?.mode).toBe("exam");
  expect(request?.settings).toEqual(DEFAULT_SETTINGS);
  expect(ids(request)).toEqual(["q1", "q2", "q3", "q4"]);
});

test.each([
  {
    name: "without an exam, no topic has a mark",
    attempts: [{ ...examMissing(), mode: "practice" as const }],
    stars: "0 of 7",
    topics: [
      "Course A (3)",
      "Module 1 (3)",
      "Topic One (2)",
      "Topic Two (1)",
      "Course B (1)",
      "Module 1 (1)",
      "Topic Four (1)",
    ],
  },
  {
    name: "after an exam, each topic shows what it has won there",
    attempts: [examMissing("q1", "q4")],
    stars: "1 of 7",
    topics: [
      "Course A (3)",
      "Module 1 (3)",
      "Topic One (2) not passed, 50%",
      "Topic Two (1) gold star",
      "Course B (1)",
      "Module 1 (1)",
      "Topic Four (1) not passed, 0%",
    ],
  },
  {
    name: "a topic with subtopics has a star once each of them has one",
    attempts: [examMissing("q1")],
    stars: "4 of 7",
    topics: [
      "Course A (3)",
      "Module 1 (3)",
      "Topic One (2) not passed, 50%",
      "Topic Two (1) gold star",
      "Course B (1) gold star",
      "Module 1 (1) gold star",
      "Topic Four (1) gold star",
    ],
  },
  {
    name: "in the end, every topic has a star, and then there is a minigame",
    attempts: [examMissing("q3"), examMissing("q1")],
    stars: "7 of 7",
    topics: [
      "Course A (3) gold star",
      "Module 1 (3) gold star",
      "Topic One (2) gold star",
      "Topic Two (1) gold star",
      "Course B (1) gold star",
      "Module 1 (1) gold star",
      "Topic Four (1) gold star",
      "Minigame",
    ],
  },
])("$name", async ({ attempts, stars, topics }) => {
  const user = userEvent.setup();
  stubBank();
  vi.mocked(readAttempts).mockResolvedValue(attempts);
  renderPage();
  await settings();
  await screen.findByRole("link", { name: "Your history" }); // So the quizzes are read, too.
  await openExamTopics(user);

  const count = screen.getByRole("img", { name: "Gold stars:" }).parentElement!;
  expect(count).toBeVisible();
  expect(count.textContent.trim()).toBe(stars);
  const boxes = within(group("Exam topics")).getAllByRole("checkbox");
  expect(boxes).toHaveLength(topics.length);
  for (const [i, box] of boxes.entries()) {
    expect(box).toHaveAccessibleName(topics[i]);
  }

  await user.click(mode("Practice Mode"));
  await openEverything(user);
  expect(topic(/^Topic One \(2\)$/)).toBeVisible();
  expect(screen.queryByRole("img")).toBeNull();
});

/** The start page with the exam topics open, of someone who has every star. */
async function renderWithEveryStar(game = minigame) {
  const user = userEvent.setup();
  stubBank();
  vi.mocked(readAttempts).mockResolvedValue([examMissing()]);
  const onStart = renderPage(undefined, game);
  await settings();
  await screen.findByRole("link", { name: "Your history" });
  await openExamTopics(user);
  return { user, onStart, game: () => topic(/^Minigame$/) };
}

test("the minigame is a choice instead of the topics, and Start quiz plays it", async () => {
  const { user, onStart, game } = await renderWithEveryStar();
  expect(status()).toHaveTextContent(/^Choose a topic$/);
  await user.click(topic(/^Topic One/));

  await user.click(game());
  expect(ticked()).toEqual([game()]);
  expect(status()).toHaveTextContent(/^Best score: 14$/);

  for (const other of [/^Topic One/, /^Course A/]) {
    await user.click(topic(other));
    expect(game()).not.toBeChecked();
    expect(status()).toHaveTextContent(/questions$/);
    await user.click(game());
    expect(ticked()).toEqual([game()]);
  }

  await user.click(game());
  expect(ticked()).toEqual([]);
  expect(status()).toHaveTextContent(/^Choose a topic$/);
  expect(start()).toBeDisabled();

  await user.click(game());
  await user.click(examLine());
  expect(examLine().textContent).toBe("Exam topics: Minigame");
  await user.keyboard("{Enter}");
  expect(minigame.onStart).toHaveBeenCalledOnce();
  expect(onStart).not.toHaveBeenCalled();
});

test("before the first game, there is no best score to show", async () => {
  const { user, game } = await renderWithEveryStar({
    ...minigame,
    bestScore: null,
  });
  await user.click(game());
  expect(status()).toBeEmptyDOMElement();
  expect(start()).toBeEnabled();
});

test("in Practice Mode, there is no minigame, even if it's still ticked in the other one", async () => {
  const { user, onStart, game } = await renderWithEveryStar();
  await user.click(game());
  await user.click(mode("Practice Mode"));
  expect(screen.queryByRole("checkbox", { name: "Minigame" })).toBeNull();
  expect(status()).toHaveTextContent(/^4 questions$/);
  await user.click(start());
  expect(onStart).toHaveBeenCalledOnce();
  expect(minigame.onStart).not.toHaveBeenCalled();

  await user.click(mode("Exam Mode"));
  expect(game()).toBeChecked();
});
