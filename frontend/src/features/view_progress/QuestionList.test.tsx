import "fake-indexeddb/auto";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  bankWith,
  day,
  known,
  numbers,
  quiz,
  quizLine,
  renderPage,
  slider,
  slideTo,
} from "@/features/view_progress/test-helpers";

vi.mock(import("@/shared/attempts/store"), () => ({ readAttempts: vi.fn() }));

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // Without a stored bank.
  window.history.replaceState(null, ""); // As after a click on a link to the page.
});

afterEach(() => {
  vi.restoreAllMocks();
});

const BANK = bankWith(
  [
    "Course",
    "Course > Build",
    "Course > Build > Context",
    "Course > Build > Tools",
    "Course > Build > Tools > MCP",
    "Course > Run",
    "Course > Run > Sandboxes",
  ],
  {
    "Context 1": "Course > Build > Context",
    "Context 2": "Course > Build > Context",
    "Context 3": "Course > Build > Context",
    "MCP 1": "Course > Build > Tools > MCP",
    "MCP 2": "Course > Build > Tools > MCP",
    "MCP 3": "Course > Build > Tools > MCP",
    "Sandboxes 1": "Course > Run > Sandboxes",
  },
);

/** The newest first, as in the browser's database. */
const QUIZZES = [
  quiz("third", 18, { "MCP 1": true, Retired: false }, "MCP"),
  quiz("second", 16, { "Context 1": true, "Context 2": false }, "Context"),
  quiz("first", 14, {
    "Context 1": false,
    "Context 2": true,
    "Context 3": true,
    "MCP 1": true,
    "MCP 2": false,
  }),
];

async function openPage(quizzes = QUIZZES, bank = BANK) {
  const user = userEvent.setup();
  renderPage(quizzes, bank);
  await screen.findByRole("heading", { name: "Your questions" });
  return user;
}

const topic = () => screen.getByRole("combobox", { name: "Topic" });
/** Chooses what the page is about. The browser's list has spaces before the name. */
const choose = (user: UserEvent, name: string) =>
  user.selectOptions(topic(), screen.getByRole("option", { name }));
const caption = () => screen.getByText(/^Score of each quiz/);
const kinds = () =>
  screen.queryAllByRole("radio").map((radio) => {
    const label = radio.closest("label")!.textContent;
    return (radio as HTMLInputElement).checked ? `(${label})` : label;
  });
const kind = (name: string) =>
  screen.getByRole("radio", { name: new RegExp(`^${name}`) });
/** The line of a topic or a question. A click on it opens and closes it. */
const line = (text: string) =>
  [...document.querySelectorAll("summary")].find((summary) =>
    summary.textContent.startsWith(text),
  )!;

/** What a line says, with the answers in words. */
function words(line: Element): string {
  const marks = line.querySelector(".answer-marks")?.getAttribute("aria-label");
  return marks ? `${marks}: ${line.textContent}` : line.textContent;
}

/** Every line in the list, with an indent for its level. */
function list(): string[] {
  const items = ".topic-progress > li, .question-progress > li";
  return [...document.querySelectorAll(items)].map((item) => {
    let indent = "";
    let above = item.parentElement!.closest("li");
    while (above) {
      indent += "  ";
      above = above.parentElement!.closest("li");
    }
    return indent + words(item.querySelector("summary, .not-asked")!);
  });
}

const OVERVIEW = [
  "Build 3 of 6",
  "  Context 2 of 3",
  "  Tools 1 of 3",
  "    MCP 1 of 3",
  "Run 0 of 1",
  "  Sandboxes 0 of 1",
];

test("the list starts with every topic, and a topic opens to show its questions", async () => {
  const user = await openPage();
  expect(list()).toEqual(OVERVIEW);
  const bar = within(line("Context")).getByRole("img");
  expect(bar).toHaveAccessibleName("1 wrong last time, 0 not asked yet");
  expect(
    [...bar.children].map((part) => (part as HTMLElement).style.width),
  ).toEqual(["66.6667%", "33.3333%"]);

  await user.click(line("MCP"));
  expect(list()).toEqual([
    ...OVERVIEW.slice(0, 4),
    "      right, right: MCP 1",
    "      wrong: MCP 2",
    "      Not asked yetMCP 3",
    ...OVERVIEW.slice(4),
  ]);

  // The topics above the ones with questions can close as well.
  await user.click(line("Build"));
  expect(list()).toEqual(["Build 3 of 6", ...OVERVIEW.slice(4)]);
  await user.click(line("Build"));
  expect(list()).toHaveLength(9); // MCP is still open in it.
});

test("a kind shows only its questions, with their topics open", async () => {
  const user = await openPage();
  expect(kinds()).toEqual([
    "(Every question (7))",
    "Improved (1)",
    "Always right (2)",
    "Slipped back (1)",
    "Never right yet (1)",
    "Not asked yet (2)",
  ]);
  expect(
    screen.getByRole("group", { name: "Your questions" }),
  ).toBeInTheDocument();

  await user.click(kind("Slipped back"));
  expect(list()).toEqual([
    "Build 3 of 6",
    "  Context 2 of 3",
    "    right, wrong: Context 2",
  ]);

  await user.click(line("Build")); // Only closes it here.

  await user.click(kind("Not asked yet"));
  expect(list()).toEqual([
    "Build 3 of 6",
    "  Tools 1 of 3",
    "    MCP 1 of 3",
    "      MCP 3", // Without "Not asked yet", which the choice says already.
    "Run 0 of 1",
    "  Sandboxes 0 of 1",
    "    Sandboxes 1",
  ]);

  await user.click(kind("Every question"));
  expect(list()).toEqual(OVERVIEW);
});

test("a topic changes the numbers, the quizzes, their scores and the list", async () => {
  const user = await openPage();
  expect(
    within(topic())
      .getAllByRole("option")
      .map((option) => option.textContent.replaceAll("\u00a0", ".")),
  ).toEqual([
    "Every topic",
    "Build",
    "....Context",
    "....Tools",
    "........MCP",
    "Run",
    "....Sandboxes",
  ]);
  expect(document.querySelector(".topic-select > span")).toHaveTextContent(
    "Every topic ▾",
  );
  expect(caption()).toHaveTextContent(/^Score of each quiz:/);
  expect(quizLine()).toHaveTextContent(/^Practice quiz: MCP 50%, 1 of 2, /);

  await choose(user, "MCP");
  expect(document.querySelector(".topic-select > span")).toHaveTextContent(
    "MCP ▾",
  );
  expect(known()).toBe("You know 1 of 3 questions");
  expect(numbers()).toEqual([
    "1 right last time",
    "1 wrong last time",
    "1 not asked yet",
  ]);
  expect(kinds()).toEqual([
    "(Every question (3))",
    "Always right (1)",
    "Never right yet (1)",
    "Not asked yet (1)",
  ]);
  // The topic itself needs no line.
  expect(list()).toEqual([
    "right, right: MCP 1",
    "wrong: MCP 2",
    "Not asked yetMCP 3",
  ]);

  // The second quiz asked nothing in this topic, and the scores are the ones in it alone.
  expect(caption()).toHaveTextContent(/^Score of each quiz in this topic:/);
  expect(slider()).toHaveAttribute("max", "2");
  expect(quizLine()).toHaveTextContent(
    /^Practice quiz: MCP 100%, 1 of 1 in this topic, /,
  );
  slideTo(1);
  expect(quizLine()).toHaveTextContent(
    /^Exam: all topics 50%, 1 of 2 in this topic, /,
  );
  expect(slider()).toHaveAttribute(
    "aria-valuetext",
    `Exam: all topics, ${day(14)}, 50% in this topic. You knew 1 of 3 questions, 1 wrong last time, 1 not asked yet`,
  );

  // A topic above others has them in its list.
  await choose(user, "Build");
  expect(known()).toBe("You know 3 of 6 questions");
  expect(list()).toEqual(["Context 2 of 3", "Tools 1 of 3", "  MCP 1 of 3"]);
});

test("another topic starts at its latest quiz, because it has other ones", async () => {
  const user = await openPage();
  slideTo(1);
  expect(known()).toBe("You knew 3 of 7 questions");
  await choose(user, "Context");
  expect(slider()).toHaveAttribute("max", "2");
  expect(slider()).toHaveValue("2");
  expect(known()).toBe("You know 2 of 3 questions");

  slideTo(0);
  await choose(user, "Every topic");
  expect(slider()).toHaveValue("3");
});

test("in a topic without any question of the chosen kind, it shows every question", async () => {
  const user = await openPage();
  await user.click(kind("Slipped back"));
  await choose(user, "MCP");
  expect(kinds()[0]).toBe("(Every question (3))");
  expect(list()).toHaveLength(3);

  await choose(user, "Context");
  expect(kinds()).toContain("(Slipped back (1))");
  expect(list()).toEqual(["right, wrong: Context 2"]);
});

test("a topic that no quiz has asked about has only its questions", async () => {
  const user = await openPage();
  await choose(user, "Sandboxes");
  expect(known()).toBe("You know 0 of 1 questions");
  expect(numbers()[2]).toBe("1 not asked yet");
  expect(screen.queryByRole("slider")).not.toBeInTheDocument();
  expect(document.querySelector(".progress-charts")).toBeNull();
  expect(quizLine()).toBeNull();
  expect(kinds()).toEqual([]); // All of them are of one kind.
  expect(list()).toEqual(["Sandboxes 1"]);
});

test("a question shows its latest eight answers, and opens to show all of them, each with its quiz", async () => {
  const quizzes = Array.from({ length: 10 }, (_, i) =>
    quiz(`quiz-${i}`, 10 + i, { a: i % 3 === 0 }, `Topic ${i}`),
  ).toReversed();
  const user = await openPage(quizzes, bankWith(["Course"], { a: "Course" }));
  const marks = "wrong, right, wrong, wrong, right, wrong, wrong, right";
  expect(list()).toEqual([`${marks}: … a`]);
  expect(screen.queryByRole("link", { name: /Topic 0/ })).toBeNull();

  await user.click(line("… a"));
  const answers = [...document.querySelectorAll(".given-answers > li")];
  expect(answers.map(words).slice(0, 2)).toEqual([
    `right: ${day(19)}Practice quiz: Topic 9`,
    `wrong: ${day(18)}Practice quiz: Topic 8`,
  ]);
  expect(answers.map(words).at(-1)).toBe(
    `right: ${day(10)}Practice quiz: Topic 0`,
  );
  expect(answers).toHaveLength(10);

  expect(screen.getByRole("link", { name: /Topic 4/ })).toHaveAttribute(
    "href",
    "/history/quiz-4",
  );
});

test("what opens comes into view: the first line of a topic, and every answer to a question", async () => {
  const user = await openPage();
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");

  await user.click(line("Context"));
  await user.click(line("Context 1"));
  await user.click(line("Sandboxes"));
  // Each time, the line that was clicked comes last, so it stays in view.
  expect(scroll.mock.contexts).toEqual([
    line("Context 1"),
    line("Context"),
    document.querySelector(".given-answers"),
    line("Context 1"),
    document.querySelector(".not-asked"),
    line("Sandboxes"),
  ]);
  expect(scroll.mock.calls).toEqual(Array(6).fill([{ block: "nearest" }]));

  await user.click(line("Context 1"));
  await user.click(line("Context"));
  expect(scroll).toHaveBeenCalledTimes(6); // Not when something closes.
});

test("the Back button finds the page as it was, and a link opens a new one", async () => {
  const user = await openPage();
  await choose(user, "Build");
  await user.click(kind("Every question"));
  await user.click(line("Context"));
  await user.click(line("Context 1"));
  await user.click(line("Tools"));
  const before = list();
  expect(before).toHaveLength(5);
  const isOpen = () => line("Context 1").parentElement!.hasAttribute("open");
  expect(isOpen()).toBe(true);

  cleanup();
  await openPage();
  expect(topic()).toHaveDisplayValue("Build");
  expect(list()).toEqual(before);
  expect(isOpen()).toBe(true);

  await userEvent.click(kind("Improved"));
  cleanup();
  await openPage();
  expect(kinds()).toContain("(Improved (1))");

  cleanup();
  window.history.pushState(null, "");
  await openPage();
  expect(topic()).toHaveDisplayValue("Every topic");
  expect(list()).toEqual(OVERVIEW);
});

test("a topic that a newer version of the questions no longer has becomes every topic", async () => {
  window.history.replaceState({ topic: "Course\nBuild\nGone" }, "");
  await openPage();
  expect(topic()).toHaveDisplayValue("Every topic");
  expect(known()).toBe("You know 3 of 7 questions");
  expect(list()).toEqual(OVERVIEW);
});
