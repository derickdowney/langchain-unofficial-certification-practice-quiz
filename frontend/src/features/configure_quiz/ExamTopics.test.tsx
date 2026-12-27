import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  FOUR,
  ONE,
  OPTIONS_LINE,
  attemptMissing,
  group,
  ids,
  minigame,
  mode,
  most,
  nightmare,
  nightmareMissing,
  openEverything,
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

test("when nothing has the focus, Tab goes to the first topic of the exam", async () => {
  const user = userEvent.setup();
  stubBank();
  renderPage();
  await settings();
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  fireEvent.click(mode("Exam Mode")); // Without the focus, as in Safari.
  expect(group("Exam topics")).toHaveFocus();
  expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
  await user.tab();
  expect(topic(/^Course A/)).toHaveFocus();

  // With an arrow key, the visitor is still on the modes, and Tab goes there anyway.
  await user.click(mode("Practice Mode"));
  await user.keyboard("{ArrowUp}");
  expect(mode("Exam Mode")).toBeChecked();
  expect(mode("Exam Mode")).toHaveFocus();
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

  await user.click(mode("Exam Mode"));
  expect(screen.queryByText(OPTIONS_LINE)).toBeNull();
  expect(group("Exam topics")).toBeVisible();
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
  await user.click(mode("Exam Mode"));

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

test("Nightmare Mode is ticked whenever every topic is, and asks every question", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  await user.click(mode("Exam Mode"));

  // It ticks the topics that aren't yet, and one topic less unticks it.
  await user.click(topic(/^Topic One/));
  await user.click(nightmare());
  expect(ticked()).toEqual(screen.getAllByRole("checkbox"));
  expect(status()).toHaveTextContent(/^4 questions$/);
  await user.click(topic(/^Topic Two/));
  expect(nightmare()).not.toBeChecked();
  expect(status()).toHaveTextContent(/^3 questions$/);

  // It also unticks all of them.
  await user.click(topic(/^Topic Two/));
  expect(nightmare()).toBeChecked();
  await user.click(nightmare());
  expect(ticked()).toEqual([]);
  expect(status()).toHaveTextContent(/^Choose a topic$/);

  for (const name of [/^Topic Four/, /^Topic One/, /^Topic Two/]) {
    expect(nightmare()).not.toBeChecked();
    await user.click(topic(name));
  }
  expect(nightmare()).toBeChecked();
  await user.click(start());
  const [request] = onStart.mock.lastCall ?? [];
  expect(request?.mode).toBe("exam");
  expect(request?.settings).toEqual(DEFAULT_SETTINGS); // No topic: every one, even those that come later.
  expect(ids(request)).toEqual(["q1", "q2", "q3", "q4"]);
});

test.each([
  {
    name: "without an exam, no topic has a mark",
    attempts: [{ ...nightmareMissing(), mode: "practice" as const }],
    stars: "0 of 3",
    lines: {
      "Topic One (2)": [],
      "Topic Two (1)": [],
      "Topic Four (1)": [],
      "Nightmare Mode: every question (4)": [],
    },
  },
  {
    name: "after an exam, each topic shows what it has won there",
    attempts: [nightmareMissing("q1", "q4")],
    stars: "1 of 3",
    lines: {
      "Topic One (2) not passed, 50%": ["✗ 50%"],
      "Topic Two (1) gold star": [""],
      "Topic Four (1) not passed, 0%": ["✗ 0%"],
      "Nightmare Mode: every question (4) not passed, 50%": ["✗ 50%"],
    },
  },
  {
    name: "in the end, every topic has a star, and so has Nightmare Mode",
    attempts: [nightmareMissing(), nightmareMissing("q1")],
    stars: "3 of 3",
    lines: {
      "Topic One (2) gold star": [""],
      "Topic Two (1) gold star": [""],
      "Topic Four (1) gold star": [""],
      "Nightmare Mode: every question (4) gold star": [""],
    },
  },
])("$name", async ({ attempts, stars, lines }) => {
  const user = userEvent.setup();
  stubBank();
  vi.mocked(readAttempts).mockResolvedValue(attempts);
  renderPage();
  await settings();
  await screen.findByRole("link", { name: "Your history" }); // So the quizzes are read, too.
  await user.click(mode("Exam Mode"));

  const count = screen.getByRole("img", { name: "Gold stars:" }).parentElement!;
  expect(count.textContent.trim()).toBe(stars);
  const marksIn = (element: HTMLElement) =>
    within(element)
      .queryAllByRole("img")
      .map((mark) => mark.textContent);
  for (const [name, marks] of Object.entries(lines)) {
    const line = screen.getByRole("checkbox", { name }).closest("label")!;
    expect(marksIn(line)).toEqual(marks);
  }
  // The minigame is only for those who have them all.
  expect(screen.queryAllByRole("checkbox", { name: "Minigame" })).toHaveLength(
    stars === "3 of 3" ? 1 : 0,
  );
  // None for a course or a module.
  expect(marksIn(group("Exam topics"))).toHaveLength(
    1 + Object.values(lines).flat().length,
  );

  await user.click(mode("Practice Mode"));
  await openEverything(user);
  expect(topic(/^Topic One \(2\)$/)).toBeVisible();
  expect(screen.queryByRole("img")).toBeNull();
});

/** The start page in Exam Mode, of someone who has every star. */
async function renderWithEveryStar(game = minigame) {
  const user = userEvent.setup();
  stubBank();
  vi.mocked(readAttempts).mockResolvedValue([nightmareMissing()]);
  const onStart = renderPage(undefined, game);
  await settings();
  await screen.findByRole("link", { name: "Your history" });
  await user.click(mode("Exam Mode"));
  return { user, onStart, game: () => topic(/^Minigame$/) };
}

test("the minigame is a choice instead of the topics, and Start quiz plays it", async () => {
  const { user, onStart, game } = await renderWithEveryStar();
  expect(status()).toHaveTextContent(/^Choose a topic$/);
  await user.click(topic(/^Topic One/));

  await user.click(game());
  expect(ticked()).toEqual([game()]);
  expect(status()).toHaveTextContent(/^Best score: 14$/);

  for (const other of [/^Topic One/, /^Nightmare Mode/]) {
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
