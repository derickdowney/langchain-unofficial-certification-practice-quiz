import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ConfigureQuizPage } from "@/features/configure_quiz/ConfigureQuizPage";
import type { QuizRequest } from "@/features/configure_quiz/logic";
import type { Attempt } from "@/shared/attempts/attempt";
import { readAttempts } from "@/shared/attempts/store";
import { SITE_NAME, SITE_STATUS } from "@/shared/disclaimer";
import {
  BANK_FORMAT,
  type BankQuestion,
  type QuestionBank,
} from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";
import { useShortcuts } from "@/shared/ui/useShortcuts";

vi.mock(import("@/shared/attempts/store"), () => ({ readAttempts: vi.fn() }));

beforeEach(() => {
  vi.mocked(readAttempts).mockReset().mockResolvedValue([]);
  minigame.onStart.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const ONE = ["Course A", "Module 1", "Topic One"];
const TWO = ["Course A", "Module 1", "Topic Two"];
const FOUR = ["Course B", "Module 1", "Topic Four"];

function question(id: string, topic: string[]): BankQuestion {
  return {
    id,
    revision_id: 1,
    type: "true_false",
    section: "build",
    topic,
    prompt: id,
    choices: [
      { id: 0, text: "True", correct: true },
      { id: 1, text: "False", correct: false },
    ],
    tags: [],
  };
}

const bank: QuestionBank = {
  format: BANK_FORMAT,
  version: "a",
  topics: [
    ["Course A"],
    ["Course A", "Module 1"],
    ONE,
    TWO,
    ["Course B"],
    ["Course B", "Module 1"],
    FOUR,
  ],
  questions: [
    question("q1", ONE),
    question("q2", ONE),
    question("q3", TWO),
    question("q4", FOUR),
  ],
};

// jsdom has no IndexedDB, so these tests always download the bank.
const bankResponse = (body: QuestionBank = bank) => Response.json(body);

const minigame = {
  bestScore: 14 as number | null,
  onStart: vi.fn<() => void>(),
};

/** `alongside` is shown next to the page. Gives the `onStart` it was given. */
function renderPage(alongside?: ReactNode, firstKey = 2, game = minigame) {
  // retry: false, because the default retries would outlast the test's timeout.
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const onStart = vi.fn<(request: QuizRequest) => void>();
  renderHook(useShortcuts); // As App does.
  const page = (
    <ConfigureQuizPage
      onStart={onStart}
      minigame={game}
      continueQuiz={<p>Continue the quiz</p>}
      firstKey={firstKey}
    />
  );
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Routes>
          <Route path="/" element={page} />
          <Route path="/history" element={<main>The history</main>} />
          <Route path="/progress" element={<main>The progress</main>} />
        </Routes>
      </MemoryRouter>
      {alongside}
    </QueryClientProvider>,
  );
  return onStart;
}

function stubBank(body: QuestionBank = bank) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => bankResponse(body)),
  );
}

/** A finished quiz of the whole bank, in which these questions were wrong. */
const attemptMissing = (...missed: string[]) =>
  ({
    answers: bank.questions.map(({ id }) => ({
      question_id: id,
      correct: !missed.includes(id),
    })),
  }) as Attempt;

/** A finished exam of every topic, in which these questions were wrong. */
const nightmareMissing = (...missed: string[]): Attempt => ({
  ...attemptMissing(...missed),
  mode: "exam",
  settings: DEFAULT_SETTINGS,
});

/** Waits until the questions are loaded. */
const settings = () => screen.findByRole("group", { name: "Mode" });
const status = () => screen.getByRole("status");
const topic = (name: RegExp) => screen.getByRole("checkbox", { name });
const tag = topic; // Both are checkboxes.
const start = () => screen.getByRole("button", { name: "Start quiz" });
const most = () =>
  screen.getByRole("spinbutton", { name: "How many questions at most?" });
const mode = (name: "Exam Mode" | "Practice Mode") =>
  screen.getByRole("radio", { name: new RegExp(`^${name}:`) });
const nightmare = () => topic(/^Nightmare Mode: every question \(4\)$/);
const ticked = () => screen.queryAllByRole("checkbox", { checked: true });
/** The line that opens and closes the practice options. It can go on after its name. */
const OPTIONS_LINE = /^Practice options/;
const optionsLine = () => screen.getByText(OPTIONS_LINE);
/** The line of a section in there, such as "Tags". */
const sectionLine = (name: string) =>
  screen.getByText(new RegExp(`^${name}(:|$)`), { selector: "summary" });
const group = (name: string) => screen.getByRole("group", { name });
const button = (name: string) => screen.getByRole("button", { name });
/** Opens the practice options and everything in them: at first, their sections are closed. */
async function openEverything(user: UserEvent) {
  await user.click(optionsLine());
  await user.click(button("Expand all"));
}
const ids = (request: QuizRequest | undefined) =>
  request?.questions.map(({ id }) => id).toSorted();

test("by default, a quiz asks every question, shuffled", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();

  expect(screen.getByRole("heading", { name: SITE_NAME })).toBeInTheDocument();
  expect(screen.getByText(SITE_STATUS)).toBeInTheDocument();
  expect(screen.getByText("Continue the quiz")).toBeInTheDocument();
  expect(screen.getByText("Loading the questions…")).toBeInTheDocument();
  expect(await settings()).toBeInTheDocument();
  expect(status()).toHaveTextContent(/^4 questions$/);
  expect(screen.getByRole("radio", { name: "Shuffled" })).toBeChecked();
  expect(most()).toHaveValue(null);
  expect(screen.queryAllByRole("checkbox", { checked: true })).toEqual([]);

  await user.click(start());

  const [request] = onStart.mock.lastCall ?? [];
  expect(request?.mode).toBe("practice");
  expect(request?.bank).toEqual(bank);
  expect(request?.settings).toEqual(DEFAULT_SETTINGS);
  expect(ids(request)).toEqual(["q1", "q2", "q3", "q4"]);
});

test("a chosen topic changes the number, and half-ticks the topics above it", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  await openEverything(user);
  expect(group("Topics")).toHaveAccessibleDescription(
    "Leave all empty to practice every topic.",
  );

  await user.click(topic(/^Topic One \(2\)$/));

  expect(status()).toHaveTextContent(/^2 questions$/);
  const moduleA = topic(/^Module 1 \(3\)$/) as HTMLInputElement;
  const courseA = topic(/^Course A \(3\)$/) as HTMLInputElement;
  for (const parent of [moduleA, courseA]) {
    expect(parent).not.toBeChecked();
    expect(parent.indeterminate).toBe(true);
  }
  expect((topic(/^Course B/) as HTMLInputElement).indeterminate).toBe(false);

  await user.click(topic(/^Topic Two/));
  expect(status()).toHaveTextContent(/^3 questions$/);
  expect(courseA).toBeChecked();
  expect(courseA.indeterminate).toBe(false);
  expect(topic(/^Topic One/)).toBeChecked();

  await user.click(start());
  const [request] = onStart.mock.lastCall ?? [];
  expect(request?.settings?.topics).toEqual([ONE, TWO]); // Not the course.
  expect(ids(request)).toEqual(["q1", "q2", "q3"]);
});

test("a topic goes by its own name, also when it's the only one in its course", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  await openEverything(user);

  await user.click(topic(/^Topic Four/));
  expect(topic(/^Course B/)).toBeChecked();
  await user.click(sectionLine("Topics"));
  expect(sectionLine("Topics")).toHaveTextContent(/^Topics: Topic Four$/);
  await user.click(optionsLine());
  expect(optionsLine()).toHaveTextContent(/^4Practice options: Topic Four$/);

  await user.click(start());
  expect(onStart.mock.lastCall?.[0].settings.topics).toEqual([FOUR]);
});

/** The bank with tags on the first three questions. */
const taggedBank: QuestionBank = {
  ...bank,
  questions: bank.questions.map((question, i) => ({
    ...question,
    tags: [["mcp"], ["cli", "mcp"], ["skills"], []][i],
  })),
};

test("chosen tags change the number, the lines and the quiz", async () => {
  const user = userEvent.setup();
  stubBank(taggedBank);
  const onStart = renderPage();
  await settings();
  await openEverything(user);
  const tags = within(group("Tags"));
  expect(
    tags.getAllByRole("listitem").map(({ textContent }) => textContent),
  ).toEqual(["cli (1)", "mcp (2)", "skills (1)"]);

  await user.click(tag(/^skills/));
  expect(status()).toHaveTextContent(/^1 question$/);
  await user.click(sectionLine("Tags"));
  expect(sectionLine("Tags")).toHaveTextContent(/^Tags: skills$/);
  await user.click(sectionLine("Tags"));

  await user.click(tag(/^mcp/));
  expect(tag(/^mcp/)).toBeChecked();
  expect(tag(/^cli/)).not.toBeChecked();
  expect(status()).toHaveTextContent(/^3 questions$/);
  await user.click(sectionLine("Tags"));
  expect(sectionLine("Tags")).toHaveTextContent(/^Tags: 2 chosen$/);
  expect(optionsLine()).toHaveTextContent(/Practice options$/);
  await user.click(optionsLine());
  expect(optionsLine()).toHaveTextContent(/: 2 tags$/);
  await user.click(optionsLine());

  await user.click(topic(/^Topic One/));
  expect(status()).toHaveTextContent(/^2 questions$/);

  await user.click(start());
  const [request] = onStart.mock.lastCall ?? [];
  expect(request?.settings).toEqual({
    ...DEFAULT_SETTINGS,
    topics: [ONE],
    tags: ["mcp", "skills"],
  });
  expect(ids(request)).toEqual(["q1", "q2"]);
});

test("nothing can start while no question matches", async () => {
  const user = userEvent.setup();
  stubBank(taggedBank);
  const onStart = renderPage();
  await settings();
  await openEverything(user);
  await user.click(tag(/^skills/));
  await user.click(topic(/^Topic Four/));

  expect(status()).toHaveTextContent(/^No question matches$/);
  expect(start()).toBeDisabled();
  await user.keyboard("{Enter}");
  expect(onStart).not.toHaveBeenCalled();

  await user.click(tag(/^skills/));
  expect(status()).toHaveTextContent(/^1 question$/);
  await user.keyboard("{Enter}");
  expect(ids(onStart.mock.lastCall?.[0])).toEqual(["q4"]);
});

test("without tags in the bank, there is no such choice", async () => {
  const user = userEvent.setup();
  stubBank();
  renderPage();
  await settings();
  await openEverything(user);
  expect(group("Topics")).toBeVisible();
  expect(screen.queryByRole("group", { name: "Tags" })).toBeNull();

  // The button doesn't wait for a section that isn't there.
  await user.click(sectionLine("Order"));
  await user.click(sectionLine("Topics"));
  expect(button("Collapse all")).toBeVisible();
  await user.click(sectionLine("Limit"));
  expect(button("Expand all")).toBeVisible();
});

test("the order and the most questions reach onStart", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  await openEverything(user);

  await user.click(screen.getByRole("radio", { name: /^By topic/ }));
  await user.type(most(), "3");
  expect(status()).toHaveTextContent(/^3 questions$/);
  await user.clear(most());
  await user.type(most(), "1");
  expect(status()).toHaveTextContent(/^1 question$/);
  await user.type(most(), "0"); // 10 is more than there are.
  expect(status()).toHaveTextContent(/^4 questions$/);
  await user.clear(most());
  expect(status()).toHaveTextContent(/^4 questions$/);
  await user.type(most(), "2");

  await user.click(start());
  const [request] = onStart.mock.lastCall ?? [];
  expect(request?.settings).toEqual({
    ...DEFAULT_SETTINGS,
    order: "by_topic",
    length: 2,
  });
  expect(request?.questions).toHaveLength(2);
});

// jsdom also finds what is in a closed panel, so only toBeVisible can tell whether it is open.
test("the practice options are closed at first, and their line says what was changed", async () => {
  const user = userEvent.setup();
  stubBank();
  renderPage();
  await settings();
  const options = [group("Order"), most(), group("Topics")];

  expect(optionsLine()).toHaveTextContent(/^4Practice options$/);
  for (const option of options) {
    expect(option).not.toBeVisible();
  }
  expect(start()).toBeVisible();

  // Only the lines of the sections are there at first.
  await user.click(optionsLine());
  for (const name of ["Limit", "Order", "Topics"]) {
    expect(sectionLine(name)).toBeVisible();
  }
  for (const option of options) {
    expect(option).not.toBeVisible();
  }

  await user.click(button("Expand all"));
  for (const option of options) {
    expect(option).toBeVisible();
  }
  expect(topic(/^Topic One/)).toBeVisible();
  await user.click(topic(/^Topic One/));
  await user.click(screen.getByRole("radio", { name: /^By topic/ }));
  await user.type(most(), "2");
  await user.click(optionsLine());

  expect(most()).not.toBeVisible();
  expect(optionsLine()).toHaveTextContent(
    /^4Practice options: Topic One, in course order, at most 2 questions$/,
  );
});

test("each section closes by itself, and then says what is chosen in it", async () => {
  const user = userEvent.setup();
  stubBank(taggedBank);
  renderPage();
  await settings();
  await openEverything(user);

  for (const name of ["Limit", "Order", "Tags", "Topics"]) {
    expect(sectionLine(name)).toHaveTextContent(new RegExp(`^${name}$`));
    expect(group(name)).toBeVisible();
    await user.click(sectionLine(name));
    expect(group(name)).not.toBeVisible();
    expect(sectionLine(name)).toHaveTextContent(new RegExp(`^${name}$`)); // Nothing is chosen.
  }

  await user.click(button("Expand all"));
  await user.click(screen.getByRole("radio", { name: /^By topic/ }));
  await user.click(topic(/^Topic One/));
  expect(sectionLine("Order")).toHaveTextContent(/^Order$/); // It's there to see.
  await user.click(sectionLine("Order"));
  await user.click(sectionLine("Topics"));
  expect(sectionLine("Order")).toHaveTextContent(/^Order: by topic$/);
  expect(sectionLine("Topics")).toHaveTextContent(/^Topics: Topic One$/);
  expect(group("Tags")).toBeVisible();

  for (const [typed, line] of [
    ["1", "Limit: 1 question"],
    ["2", "Limit: 12 questions"],
  ]) {
    await user.type(most(), typed);
    expect(sectionLine("Limit")).toHaveTextContent(/^Limit$/);
    await user.click(sectionLine("Limit"));
    expect(sectionLine("Limit").textContent).toBe(line);
    await user.click(sectionLine("Limit"));
  }

  // They stay as they are, whatever the visitor looks at in the meantime.
  await user.click(optionsLine());
  await user.click(optionsLine());
  await user.click(screen.getByRole("radio", { name: /^Exam Mode:/ }));
  await user.click(screen.getByRole("radio", { name: /^Practice Mode:/ }));
  expect(group("Topics")).not.toBeVisible();
  expect(group("Tags")).toBeVisible();
});

test("a topic hides the ones below it, and keeps its checkbox", async () => {
  const user = userEvent.setup();
  stubBank();
  renderPage();
  await settings();
  await openEverything(user);
  const [moduleA, moduleB] = screen.getAllByLabelText("Module 1"); // The triangles.

  await user.click(moduleA);
  expect(topic(/^Topic One/)).not.toBeVisible();
  expect(topic(/^Topic Two/)).not.toBeVisible();
  expect(topic(/^Module 1 \(3\)$/)).toBeVisible();
  expect(topic(/^Module 1 \(3\)$/)).not.toBeChecked();
  expect(topic(/^Topic Four/)).toBeVisible(); // The other course has a "Module 1" too.

  await user.click(topic(/^Module 1 \(3\)$/));
  expect(status()).toHaveTextContent(/^3 questions$/);
  expect(topic(/^Topic One/)).not.toBeVisible();
  await user.click(moduleA);
  expect(topic(/^Topic One/)).toBeVisible();
  expect(topic(/^Topic One/)).toBeChecked();

  // One with nothing below it has no triangle.
  expect(moduleB).toBeVisible();
  expect(screen.queryByLabelText("Topic Four")).toBeNull();
});

test("one button leaves only the lines of the sections, and another click opens everything", async () => {
  const user = userEvent.setup();
  stubBank(taggedBank);
  vi.mocked(readAttempts).mockResolvedValue([attemptMissing("q1")]);
  renderPage();
  await settings();
  await screen.findByRole("link", { name: "Your history" });
  await openEverything(user);
  await user.click(screen.getAllByLabelText("Module 1")[0]);

  await user.click(button("Collapse all"));
  for (const name of ["Limit", "Order", "Tags", "Topics"]) {
    expect(sectionLine(name)).toBeVisible();
    expect(group(name)).not.toBeVisible();
  }
  expect(topic(/^Only the ones I got wrong/)).toBeVisible();

  // The topics are as the visitor has left them. With one section open, there is something to close.
  await user.click(sectionLine("Topics"));
  expect(topic(/^Module 1 \(3\)$/)).toBeVisible();
  expect(topic(/^Topic One/)).not.toBeVisible();
  await user.click(button("Collapse all"));
  expect(group("Topics")).not.toBeVisible();

  await user.click(button("Expand all"));
  for (const name of ["Limit", "Order", "Tags", "Topics"]) {
    expect(group(name)).toBeVisible();
  }
  expect(topic(/^Topic One/)).toBeVisible();
});

test("the page moves only to show a section or a topic that the visitor has opened", async () => {
  const user = userEvent.setup();
  stubBank();
  renderPage();
  await settings();
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
  await openEverything(user);
  await user.click(button("Collapse all"));
  await user.click(button("Expand all"));
  await user.click(sectionLine("Topics"));
  await user.click(sectionLine("Order"));
  expect(scroll).not.toHaveBeenCalled();

  await user.click(sectionLine("Topics"));
  const [triangle] = screen.getAllByLabelText("Module 1");
  await user.click(triangle);
  expect(scroll).toHaveBeenCalledOnce();
  await user.click(triangle);
  expect(scroll.mock.contexts).toEqual([
    group("Topics").parentElement,
    triangle.closest("li"), // With its checkbox.
  ]);
  expect(scroll).toHaveBeenLastCalledWith({ block: "nearest" });
});

test("a number the browser refuses is in view again, and starts nothing", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  await openEverything(user);
  await user.type(most(), "0");
  await user.click(sectionLine("Order"));

  const limitLine = () => sectionLine("Limit");
  for (const lines of [[optionsLine], [limitLine], [limitLine, optionsLine]]) {
    for (const line of lines) {
      await user.click(line());
    }
    expect(most()).not.toBeVisible();

    await user.click(start());

    expect(most()).toBeVisible();
    expect(most()).toHaveFocus();
  }
  expect(onStart).not.toHaveBeenCalled();
  expect(group("Order")).not.toBeVisible(); // The other sections stay as they are.

  // Also right after a click, before the page has noticed that the panel is closed.
  fireEvent.click(optionsLine());
  expect(most()).not.toBeVisible();
  fireEvent.click(start());
  expect(most()).toBeVisible();
  expect(most()).toHaveFocus();
  await user.click(optionsLine()); // It still closes and opens.
  expect(most()).not.toBeVisible();
  await user.click(optionsLine());
  expect(most()).toBeVisible();
});

test("the page scrolls to the options only when they open behind the last row", async () => {
  const user = userEvent.setup();
  stubBank();
  renderPage();
  await settings();
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");

  // jsdom has no layout: everything is at 0, so nothing covers anything.
  await user.click(optionsLine());
  await user.click(optionsLine());
  expect(scroll).not.toHaveBeenCalled();

  // As on a phone: the first section ends below the top of the last row.
  vi.spyOn(
    HTMLDetailsElement.prototype,
    "getBoundingClientRect",
  ).mockReturnValue(new DOMRect(0, 0, 100, 100));
  await user.click(optionsLine());
  expect(scroll).toHaveBeenCalledOnce();

  // Back from Exam Mode they are still open, but the visitor is looking at the modes.
  await user.click(screen.getByRole("radio", { name: /^Exam Mode:/ }));
  await user.click(screen.getByRole("radio", { name: /^Practice Mode:/ }));
  expect(sectionLine("Limit")).toBeVisible();
  expect(scroll).toHaveBeenCalledOnce();
});

test("offers to try again when the questions can't be loaded", async () => {
  const fetchMock = vi.fn(async () => Response.json({}, { status: 503 }));
  vi.stubGlobal("fetch", fetchMock);
  renderPage();

  expect(
    await screen.findByText("The questions couldn't be loaded."),
  ).toBeInTheDocument();

  fetchMock.mockImplementation(async () => bankResponse());
  expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  await userEvent.keyboard("{Enter}");
  expect(await settings()).toBeInTheDocument();
});

test("says when there are no questions, and offers no start", async () => {
  stubBank({ ...bank, questions: [] });
  renderPage();

  expect(
    await screen.findByText("There are no questions yet."),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

test("Enter starts the quiz, once the questions are ready", async () => {
  const user = userEvent.setup();
  let respond: (response: Response) => void = () => {};
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise<Response>((resolve) => (respond = resolve))),
  );
  const onStart = renderPage();

  await user.keyboard("{Enter}");
  expect(screen.getByText("Loading the questions…")).toBeInTheDocument();

  respond(bankResponse());
  expect(await settings()).toBeInTheDocument();
  expect(onStart).not.toHaveBeenCalled();
  await user.keyboard("{Enter}");
  expect(onStart).toHaveBeenCalledOnce();
  expect(ids(onStart.mock.lastCall?.[0])).toEqual(["q1", "q2", "q3", "q4"]);
});

test("each setting shows its number, which picks it", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  expect(mode("Exam Mode").closest("label")).toHaveTextContent(/^2Exam/);
  expect(mode("Practice Mode").closest("label")).toHaveTextContent(/^3Pract/);
  expect(optionsLine()).toHaveTextContent(/^4Practice options/);

  await user.keyboard("4");
  expect(sectionLine("Limit")).toBeVisible();
  await user.keyboard("4");
  expect(sectionLine("Limit")).not.toBeVisible();

  // In Exam Mode, 4 is something else.
  await user.keyboard("2");
  expect(mode("Exam Mode")).toBeChecked();
  expect(nightmare().closest("label")).toHaveTextContent(/^4Nightmare Mode/);
  await user.keyboard("4");
  expect(nightmare()).toBeChecked();
  await user.keyboard("3");
  expect(mode("Practice Mode")).toBeChecked();
  expect(sectionLine("Limit")).not.toBeVisible();

  await user.keyboard("2{Enter}");
  expect(onStart.mock.lastCall?.[0].mode).toBe("exam");
  await user.keyboard("4");
  expect(nightmare()).not.toBeChecked();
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
async function renderWithEveryStar(firstKey = 2, game = minigame) {
  const user = userEvent.setup();
  stubBank();
  vi.mocked(readAttempts).mockResolvedValue([nightmareMissing()]);
  const onStart = renderPage(undefined, firstKey, game);
  await settings();
  await screen.findByRole("link", { name: "Your history" });
  await user.click(mode("Exam Mode"));
  return { user, onStart, game: () => topic(/^Minigame$/) };
}

test("the minigame is a choice instead of the topics, and Start quiz plays it", async () => {
  const { user, onStart, game } = await renderWithEveryStar();
  expect(status()).toHaveTextContent(/^Choose a topic$/);
  await user.click(topic(/^Topic One/));
  expect(game().closest("label")).toHaveTextContent(/^5Minigame$/);
  expect(screen.getByRole("link", { name: "Your history" })).toHaveTextContent(
    /^6/,
  );
  expect(screen.getByRole("link", { name: "Your progress" })).toHaveTextContent(
    /^7/,
  );

  await user.keyboard("5");
  expect(ticked()).toEqual([game()]);
  expect(status()).toHaveTextContent(/^Best score: 14$/);

  for (const other of [/^Topic One/, /^Nightmare Mode/]) {
    await user.click(topic(other));
    expect(game()).not.toBeChecked();
    expect(status()).toHaveTextContent(/questions$/);
    await user.click(game());
    expect(ticked()).toEqual([game()]);
  }

  await user.keyboard("5");
  expect(ticked()).toEqual([]);
  expect(status()).toHaveTextContent(/^Choose a topic$/);
  expect(start()).toBeDisabled();

  await user.keyboard("5{Enter}");
  expect(minigame.onStart).toHaveBeenCalledOnce();
  expect(onStart).not.toHaveBeenCalled();
});

test("before the first game, there is no best score to show", async () => {
  const { user } = await renderWithEveryStar(2, {
    ...minigame,
    bestScore: null,
  });
  await user.keyboard("5");
  expect(status()).toBeEmptyDOMElement();
  expect(start()).toBeEnabled();
});

test("in Practice Mode, there is no minigame, even if it's still ticked in the other one", async () => {
  const { user, onStart, game } = await renderWithEveryStar();
  await user.click(game());
  await user.click(mode("Practice Mode"));
  expect(screen.queryByRole("checkbox", { name: "Minigame" })).toBeNull();
  expect(status()).toHaveTextContent(/^4 questions$/);
  expect(screen.getByRole("link", { name: "Your history" })).toHaveTextContent(
    /^5/,
  );
  await user.click(start());
  expect(onStart).toHaveBeenCalledOnce();
  expect(minigame.onStart).not.toHaveBeenCalled();

  await user.click(mode("Exam Mode"));
  expect(game()).toBeChecked();
});

test("below two unfinished quizzes, the minigame takes the 8, and the progress has no key", async () => {
  const { game } = await renderWithEveryStar(5);
  expect(game()).toHaveAttribute("aria-keyshortcuts", "8");
  const [history, progress] = ["Your history", "Your progress"].map((name) =>
    screen.getByRole("link", { name }),
  );
  expect(history).toHaveTextContent(/^9Your history$/);
  expect(progress).toHaveTextContent(/^Your progress$/);
  expect(progress).not.toHaveAttribute("aria-keyshortcuts");
});

test("after its number, Tab goes to the first topic of the exam", async () => {
  const user = userEvent.setup();
  stubBank();
  renderPage();
  await settings();
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  await user.keyboard("2");
  expect(group("Exam topics")).toHaveFocus();
  expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
  await user.tab();
  expect(topic(/^Course A/)).toHaveFocus();

  // With an arrow key, the visitor is still on the modes, and Tab goes there anyway.
  await user.keyboard("3");
  mode("Practice Mode").focus();
  await user.keyboard("{ArrowUp}");
  expect(mode("Exam Mode")).toBeChecked();
  expect(mode("Exam Mode")).toHaveFocus();
});

test("the settings wait for their first key, so that their numbers don't change", async () => {
  stubBank();
  const client = new QueryClient();
  const page = (firstKey?: number) => (
    <QueryClientProvider client={client}>
      <ConfigureQuizPage
        onStart={vi.fn()}
        minigame={minigame}
        continueQuiz={null}
        firstKey={firstKey}
      />
    </QueryClientProvider>
  );
  const { rerender } = render(page(1));
  await settings(); // So the questions are loaded.

  rerender(page(undefined));

  expect(screen.getByText("Loading the questions…")).toBeInTheDocument();
  expect(screen.queryByRole("group")).not.toBeInTheDocument();
});

test.each([
  ["with the options open", "4"],
  ["in Exam Mode", "24"],
])("%s, Space scrolls the page instead of starting", async (_name, keys) => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();

  await user.keyboard(`${keys} `);
  expect(onStart).not.toHaveBeenCalled();
  await user.keyboard("{Enter}");
  expect(onStart).toHaveBeenCalledOnce();
});

test("Space starts it too, but not with Shift, Ctrl, Alt or Cmd, nor while a dialog is open", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage(<dialog open>A notice</dialog>);
  await settings();

  await user.keyboard(" ");
  expect(onStart).not.toHaveBeenCalled();

  (screen.getByRole("dialog") as HTMLDialogElement).close();
  for (const modifier of ["Shift", "Control", "Alt", "Meta"]) {
    await user.keyboard(`{${modifier}>} {/${modifier}}`);
  }
  expect(onStart).not.toHaveBeenCalled();

  await user.keyboard(" ");
  expect(onStart).toHaveBeenCalledOnce();
});

test("a focused topic keeps its own Space", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  await openEverything(user);

  topic(/^Topic Four/).focus();
  await user.keyboard(" ");

  expect(topic(/^Topic Four/)).toBeChecked();
  expect(onStart).not.toHaveBeenCalled();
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

test("the last two numbers lead to the history and the progress, once there is a finished quiz", async () => {
  const user = userEvent.setup();
  stubBank();
  vi.mocked(readAttempts).mockResolvedValue([attemptMissing()]);
  renderPage();
  await settings();
  const history = await screen.findByRole("link", { name: "Your history" });
  const progress = screen.getByRole("link", { name: "Your progress" });
  expect(history).toHaveTextContent(/^5/);
  expect(progress).toHaveTextContent(/^6/);

  // While the options are open, 5 is for the button in there.
  await user.keyboard("4");
  expect(button("Expand all")).toHaveTextContent(/^5/);
  expect(history).toHaveTextContent(/^6/);
  expect(progress).toHaveTextContent(/^7/);
  await user.keyboard("5");
  expect(group("Order")).toBeVisible();
  await user.keyboard("54");
  expect(history).toHaveTextContent(/^5/);

  // In Exam Mode as well, even if the options of Practice Mode are open.
  await user.keyboard("42");
  expect(nightmare()).toBeVisible();
  expect(history).toHaveTextContent(/^5/);
  expect(progress).toHaveTextContent(/^6/);
  await user.keyboard("5");
  expect(screen.getByText("The history")).toBeInTheDocument();
});

test("the progress has no number when there is none left", async () => {
  const user = userEvent.setup();
  stubBank();
  vi.mocked(readAttempts).mockResolvedValue([attemptMissing()]);
  renderPage(undefined, 5); // Two unfinished quizzes have the first four.
  await settings();
  const progress = await screen.findByRole("link", { name: "Your progress" });
  expect(progress).toHaveTextContent(/^9/);

  await user.keyboard("7");
  expect(screen.getByRole("link", { name: "Your history" })).toHaveTextContent(
    /^9/,
  );
  expect(progress).toHaveTextContent(/^Your progress$/);
  expect(progress).not.toHaveAttribute("aria-keyshortcuts");

  await user.keyboard("7");
  await user.keyboard("9");
  expect(screen.getByText("The progress")).toBeInTheDocument();
});

test("the number of the history doesn't press the button in the closed options", async () => {
  const user = userEvent.setup();
  stubBank();
  vi.mocked(readAttempts).mockResolvedValue([attemptMissing()]);
  renderPage();
  await settings();
  await screen.findByRole("link", { name: "Your history" });

  await user.keyboard("5");
  expect(screen.getByText("The history")).toBeInTheDocument();
});

test("the questions of the last quiz that were wrong can be practiced on their own", async () => {
  const user = userEvent.setup();
  stubBank();
  vi.mocked(readAttempts).mockResolvedValue([attemptMissing("q1", "q3")]);
  const onStart = renderPage();
  await settings();
  await user.keyboard("4");
  await user.tab(); // It's the first of the options.
  const box = screen.getByRole("checkbox", {
    name: "Only the ones I got wrong (2)",
  });
  expect(box).toHaveFocus();
  expect(box).not.toBeChecked();
  expect(status()).toHaveTextContent(/^4 questions$/);

  await user.keyboard(" ");
  expect(status()).toHaveTextContent(/^2 questions$/);
  await user.click(optionsLine());
  expect(optionsLine()).toHaveTextContent(/: the ones I got wrong$/);
  await user.click(optionsLine());

  // With a topic as well, a question must match both.
  await user.click(sectionLine("Topics"));
  await user.click(topic(/^Course B/));
  expect(status()).toHaveTextContent(/^No question matches$/);
  await user.click(topic(/^Course B/));
  await user.click(topic(/^Topic One/));
  expect(status()).toHaveTextContent(/^1 question$/);
  await user.click(topic(/^Topic One/));

  await user.click(start());
  const request = onStart.mock.lastCall?.[0];
  expect(ids(request)).toEqual(["q1", "q3"]);
  expect(request?.settings).toEqual({ ...DEFAULT_SETTINGS, only: "missed" });
  expect(request?.bank).toEqual(bank); // All of it, for the outline.

  await user.click(box);
  expect(status()).toHaveTextContent(/^4 questions$/);
  await user.click(start());
  expect(onStart.mock.lastCall?.[0].settings).toEqual(DEFAULT_SETTINGS);
});

test("without a wrong answer, there is no such choice", async () => {
  const user = userEvent.setup();
  stubBank();
  vi.mocked(readAttempts).mockResolvedValue([attemptMissing()]);
  renderPage();
  await settings();
  await screen.findByRole("link", { name: "Your history" });
  await user.click(optionsLine());

  expect(screen.queryByRole("checkbox", { name: /^Only the ones/ })).toBeNull();
  await user.tab();
  expect(sectionLine("Limit")).toHaveFocus();
});

test("while it's ticked, the choice stays, even if a quiz in another tab leaves nothing", async () => {
  const user = userEvent.setup();
  stubBank();
  vi.mocked(readAttempts).mockResolvedValue([attemptMissing("q1")]);
  renderPage();
  await settings();
  await user.click(optionsLine());
  await user.click(topic(/^Only the ones/));

  vi.mocked(readAttempts).mockResolvedValue([attemptMissing()]);
  // As when the visitor comes back to this tab.
  act(() => void window.dispatchEvent(new Event("visibilitychange")));
  const box = await screen.findByRole("checkbox", {
    name: "Only the ones I got wrong (0)",
  });
  expect(status()).toHaveTextContent(/^No question matches$/);

  await user.click(box);
  expect(box).not.toBeInTheDocument();
  expect(status()).toHaveTextContent(/^4 questions$/);
});

test("before the first finished quiz, there is no link to the history or the progress", async () => {
  stubBank();
  renderPage();
  await settings();
  await act(async () => {
    await vi.mocked(readAttempts).mock.results[0].value;
  });

  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});
