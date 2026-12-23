import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ConfigureQuizPage } from "@/features/configure_quiz/ConfigureQuizPage";
import type { QuizRequest } from "@/features/configure_quiz/logic";
import type { Attempt } from "@/shared/attempts/attempt";
import { readAttempts } from "@/shared/attempts/store";
import { SITE_NAME, SITE_STATUS } from "@/shared/disclaimer";
import type { BankQuestion, QuestionBank } from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";
import { useShortcuts } from "@/shared/ui/useShortcuts";

vi.mock(import("@/shared/attempts/store"), () => ({ readAttempts: vi.fn() }));

beforeEach(() => {
  vi.mocked(readAttempts).mockReset().mockResolvedValue([]);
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
  format: 1,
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

/** `alongside` is shown next to the page. Gives the `onStart` it was given. */
function renderPage(alongside?: ReactNode) {
  // retry: false, because the default retries would outlast the test's timeout.
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const onStart = vi.fn<(request: QuizRequest) => void>();
  renderHook(useShortcuts); // As App does.
  const page = (
    <ConfigureQuizPage
      onStart={onStart}
      continueQuiz={<p>Continue the quiz</p>}
      firstKey={2}
    />
  );
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Routes>
          <Route path="/" element={page} />
          <Route path="/history" element={<main>The history</main>} />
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

/** Waits until the questions are loaded. */
const settings = () => screen.findByRole("group", { name: "Mode" });
const status = () => screen.getByRole("status");
const topic = (name: RegExp) => screen.getByRole("checkbox", { name });
const tag = topic; // Both are checkboxes.
const start = () => screen.getByRole("button", { name: "Start quiz" });
const most = () =>
  screen.getByRole("spinbutton", { name: "How many questions at most?" });
/** The line that opens and closes the practice options. It can go on after its name. */
const OPTIONS_LINE = /^Practice options/;
const optionsLine = () => screen.getByText(OPTIONS_LINE);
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
  await user.click(optionsLine());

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
  expect(request?.settings?.topics).toEqual([["Course A"]]);
  expect(ids(request)).toEqual(["q1", "q2", "q3"]);
});

/** The bank with tags on the first three questions. */
const taggedBank: QuestionBank = {
  ...bank,
  questions: bank.questions.map((question, i) => ({
    ...question,
    tags: [["mcp"], ["cli", "mcp"], ["skills"], []][i],
  })),
};

test("chosen tags change the number, the line and the quiz", async () => {
  const user = userEvent.setup();
  stubBank(taggedBank);
  const onStart = renderPage();
  await settings();
  await user.click(optionsLine());
  const tags = within(screen.getByRole("group", { name: "Tags" }));
  expect(
    tags.getAllByRole("listitem").map(({ textContent }) => textContent),
  ).toEqual(["cli (1)", "mcp (2)", "skills (1)"]);

  await user.click(tag(/^skills/));
  expect(status()).toHaveTextContent(/^1 question$/);
  expect(optionsLine()).toHaveTextContent(/: skills$/);

  await user.click(tag(/^mcp/));
  expect(tag(/^mcp/)).toBeChecked();
  expect(tag(/^cli/)).not.toBeChecked();
  expect(status()).toHaveTextContent(/^3 questions$/);
  expect(optionsLine()).toHaveTextContent(/: 2 tags$/);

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
  await user.click(optionsLine());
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
  stubBank();
  renderPage();
  await settings();
  expect(screen.getByRole("group", { name: "Topics" })).toBeInTheDocument();
  expect(screen.queryByRole("group", { name: "Tags" })).toBeNull();
});

test("the order and the most questions reach onStart", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  await user.click(optionsLine());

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
  const options = [
    screen.getByRole("group", { name: "Order" }),
    most(),
    screen.getByRole("group", { name: "Topics" }),
  ];

  expect(optionsLine()).toHaveTextContent(/^4Practice options$/);
  for (const option of options) {
    expect(option).not.toBeVisible();
  }
  expect(start()).toBeVisible();

  await user.click(optionsLine());
  for (const option of options) {
    expect(option).toBeVisible();
  }
  await user.click(topic(/^Topic One/));
  await user.click(screen.getByRole("radio", { name: /^By topic/ }));
  await user.type(most(), "2");
  await user.click(optionsLine());

  expect(most()).not.toBeVisible();
  expect(optionsLine()).toHaveTextContent(
    /^4Practice options: Topic One, in course order, at most 2 questions$/,
  );
});

test("a number the browser refuses opens the options again, and starts nothing", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  await user.click(optionsLine());
  await user.type(most(), "0");
  await user.click(optionsLine());
  expect(most()).not.toBeVisible();

  await user.click(start());

  expect(most()).toBeVisible();
  expect(most()).toHaveFocus();
  expect(onStart).not.toHaveBeenCalled();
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

  // As on a phone: the first options end below the top of the last row.
  vi.spyOn(
    HTMLFieldSetElement.prototype,
    "getBoundingClientRect",
  ).mockReturnValue(new DOMRect(0, 0, 100, 100));
  await user.click(optionsLine());
  expect(scroll).toHaveBeenCalledOnce();

  // Back from Exam Mode they are still open, but the visitor is looking at the modes.
  await user.click(screen.getByRole("radio", { name: /^Exam Mode:/ }));
  await user.click(screen.getByRole("radio", { name: /^Practice Mode:/ }));
  expect(most()).toBeVisible();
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
  const exam = screen.getByRole("radio", { name: /^Exam Mode:/ });
  const practice = screen.getByRole("radio", { name: /^Practice Mode:/ });
  expect(exam.closest("label")).toHaveTextContent(/^2Exam Mode/);
  expect(practice.closest("label")).toHaveTextContent(/^3Practice Mode/);
  expect(optionsLine()).toHaveTextContent(/^4Practice options/);

  await user.keyboard("4");
  expect(most()).toBeVisible();
  await user.keyboard("4");
  expect(most()).not.toBeVisible();

  await user.keyboard("2");
  expect(exam).toBeChecked();
  await user.keyboard("4"); // An exam has no options.
  await user.keyboard("3");
  expect(practice).toBeChecked();
  expect(most()).not.toBeVisible();

  await user.keyboard("2{Enter}");
  expect(onStart.mock.lastCall?.[0].mode).toBe("exam");
});

test("the settings wait for their first key, so that their numbers don't change", async () => {
  stubBank();
  const client = new QueryClient();
  const page = (firstKey?: number) => (
    <QueryClientProvider client={client}>
      <ConfigureQuizPage
        onStart={vi.fn()}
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

test("with the options open, Space scrolls the page instead of starting", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();

  await user.keyboard("4 ");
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
  await user.click(optionsLine());

  topic(/^Topic Four/).focus();
  await user.keyboard(" ");

  expect(topic(/^Topic Four/)).toBeChecked();
  expect(onStart).not.toHaveBeenCalled();
});

test("Exam Mode hides the practice options, and asks every question", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  const practice = screen.getByRole("radio", { name: /^Practice Mode:/ });
  expect(practice).toBeChecked();

  await user.click(optionsLine());
  await user.click(topic(/^Topic One/));
  expect(status()).toHaveTextContent(/^2 questions$/);
  await user.click(screen.getByRole("radio", { name: /^Exam Mode:/ }));

  expect(screen.queryByText(OPTIONS_LINE)).toBeNull();
  expect(screen.queryByRole("group", { name: "Order" })).toBeNull();
  expect(screen.queryByRole("spinbutton")).toBeNull();
  expect(screen.queryByRole("group", { name: "Topics" })).toBeNull();
  expect(status()).toHaveTextContent(/^4 questions$/);

  await user.click(start());
  const [request] = onStart.mock.lastCall ?? [];
  expect(request?.mode).toBe("exam");
  expect(request?.settings).toBeNull();
  expect(ids(request)).toEqual(["q1", "q2", "q3", "q4"]);

  // Practice Mode still has its choices, and its options are still open.
  await user.click(practice);
  expect(topic(/^Topic One/)).toBeChecked();
  expect(topic(/^Topic One/)).toBeVisible();
  expect(status()).toHaveTextContent(/^2 questions$/);
});

test("the last number leads to the history, once there is a finished quiz", async () => {
  const user = userEvent.setup();
  stubBank();
  vi.mocked(readAttempts).mockResolvedValue([attemptMissing()]);
  renderPage();
  await settings();
  const history = await screen.findByRole("link", { name: "Your history" });
  expect(history).toHaveTextContent(/^5/);

  await user.keyboard("2"); // An exam has no options, so their number is free.
  expect(history).toHaveTextContent(/^4/);
  await user.keyboard("4");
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
  expect(optionsLine()).toHaveTextContent(/: the ones I got wrong$/);

  // With a topic as well, a question must match both.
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

  expect(screen.queryByRole("group", { name: "Questions" })).toBeNull();
  await user.tab();
  expect(screen.getByRole("radio", { name: "Shuffled" })).toHaveFocus();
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

test("before the first finished quiz, there is no link to the history", async () => {
  stubBank();
  renderPage();
  await settings();
  await act(async () => {
    await vi.mocked(readAttempts).mock.results[0].value;
  });

  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});
