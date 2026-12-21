import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { expect, test, vi } from "vitest";
import { ConfigureQuizPage } from "@/features/configure_quiz/ConfigureQuizPage";
import type { QuizRequest } from "@/features/configure_quiz/logic";
import { SITE_NAME } from "@/shared/disclaimer";
import type { BankQuestion, QuestionBank } from "@/shared/question_bank/bank";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";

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

const HINT =
  "Press Enter to start. Then answer with a choice's number, and press Enter for the next question.";

/** `alongside` is shown next to the page. Gives the `onStart` it was given. */
function renderPage(alongside?: ReactNode) {
  // retry: false, because the default retries would outlast the test's timeout.
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const onStart = vi.fn<(request: QuizRequest) => void>();
  render(
    <QueryClientProvider client={client}>
      <ConfigureQuizPage
        onStart={onStart}
        continueQuiz={<p>Continue the quiz</p>}
      />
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

const status = () => screen.getByRole("status");
const topic = (name: RegExp) => screen.getByRole("checkbox", { name });
const start = () => screen.getByRole("button", { name: "Start quiz" });
const ids = (request: QuizRequest | undefined) =>
  request?.questions.map(({ id }) => id).toSorted();

test("by default, a quiz asks every question, shuffled", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();

  expect(screen.getByRole("heading", { name: SITE_NAME })).toBeInTheDocument();
  expect(screen.getByText("Continue the quiz")).toBeInTheDocument();
  expect(screen.getByText("Loading the questions…")).toBeInTheDocument();
  expect(await screen.findByText(HINT)).toBeInTheDocument();
  expect(status()).toHaveTextContent(/^4 questions$/);
  expect(screen.getByRole("radio", { name: "Shuffled" })).toBeChecked();
  expect(
    screen.getByRole("spinbutton", { name: "How many questions at most?" }),
  ).toHaveValue(null);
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
  await screen.findByText(HINT);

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

test("the order and the most questions reach onStart", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await screen.findByText(HINT);

  await user.click(screen.getByRole("radio", { name: /^By topic/ }));
  const most = screen.getByRole("spinbutton", {
    name: "How many questions at most?",
  });
  await user.type(most, "3");
  expect(status()).toHaveTextContent(/^3 questions$/);
  await user.clear(most);
  await user.type(most, "1");
  expect(status()).toHaveTextContent(/^1 question$/);
  await user.type(most, "0"); // 10 is more than there are.
  expect(status()).toHaveTextContent(/^4 questions$/);
  await user.clear(most);
  expect(status()).toHaveTextContent(/^4 questions$/);
  await user.type(most, "2");

  await user.click(start());
  const [request] = onStart.mock.lastCall ?? [];
  expect(request?.settings).toEqual({
    ...DEFAULT_SETTINGS,
    order: "by_topic",
    length: 2,
  });
  expect(request?.questions).toHaveLength(2);
});

test("offers to try again when the questions can't be loaded", async () => {
  const fetchMock = vi.fn(async () => Response.json({}, { status: 503 }));
  vi.stubGlobal("fetch", fetchMock);
  renderPage();

  expect(
    await screen.findByText("The questions couldn't be loaded."),
  ).toBeInTheDocument();

  fetchMock.mockImplementation(async () => bankResponse());
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText(HINT)).toBeInTheDocument();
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
  expect(await screen.findByText(HINT)).toBeInTheDocument();
  expect(onStart).not.toHaveBeenCalled();
  await user.keyboard("{Enter}");
  expect(onStart).toHaveBeenCalledOnce();
  expect(ids(onStart.mock.lastCall?.[0])).toEqual(["q1", "q2", "q3", "q4"]);
});

test("Space starts it too, but not with Shift, Ctrl, Alt or Cmd, nor while a dialog is open", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage(<dialog open>A notice</dialog>);
  await screen.findByText(HINT);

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
  await screen.findByText(HINT);

  topic(/^Topic Four/).focus();
  await user.keyboard(" ");

  expect(topic(/^Topic Four/)).toBeChecked();
  expect(onStart).not.toHaveBeenCalled();
});

test("Exam Mode hides the practice options, and asks every question", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await screen.findByText(HINT);
  const practice = screen.getByRole("radio", { name: /^Practice Mode:/ });
  expect(practice).toBeChecked();

  await user.click(topic(/^Topic One/));
  expect(status()).toHaveTextContent(/^2 questions$/);
  await user.click(screen.getByRole("radio", { name: /^Exam Mode:/ }));

  expect(screen.queryByRole("group", { name: "Order" })).toBeNull();
  expect(screen.queryByRole("spinbutton")).toBeNull();
  expect(screen.queryByRole("group", { name: "Topics" })).toBeNull();
  expect(status()).toHaveTextContent(/^4 questions$/);

  await user.click(start());
  const [request] = onStart.mock.lastCall ?? [];
  expect(request?.mode).toBe("exam");
  expect(request?.settings).toBeNull();
  expect(ids(request)).toEqual(["q1", "q2", "q3", "q4"]);

  // Practice Mode still has its choices.
  await user.click(practice);
  expect(topic(/^Topic One/)).toBeChecked();
  expect(status()).toHaveTextContent(/^2 questions$/);
});
