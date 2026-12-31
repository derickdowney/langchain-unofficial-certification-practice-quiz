import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ConfigureQuizPage } from "@/features/configure_quiz/ConfigureQuizPage";
import {
  attemptMissing,
  bank,
  bankResponse,
  ids,
  minigame,
  most,
  openEverything,
  renderPage,
  sectionLine,
  settings,
  start,
  status,
  stubBank,
  topic,
} from "@/features/configure_quiz/test-helpers";
import type { Attempt } from "@/shared/attempts/attempt";
import { readAttempts } from "@/shared/attempts/store";
import { SITE_NAME, SITE_STATUS } from "@/shared/disclaimer";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";

vi.mock(import("@/shared/attempts/store"), () => ({ readAttempts: vi.fn() }));

beforeEach(() => {
  vi.mocked(readAttempts).mockReset().mockResolvedValue([]);
  minigame.onStart.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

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

test("offers to try again when the questions can't be loaded", async () => {
  const fetchMock = vi.fn(async () => Response.json({}, { status: 503 }));
  vi.stubGlobal("fetch", fetchMock);
  renderPage();

  expect(
    await screen.findByText("The questions couldn't be loaded."),
  ).toBeInTheDocument();

  fetchMock.mockImplementation(async () => bankResponse());
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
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

test("the settings wait for the unfinished quizzes, which Start quiz could replace without asking", async () => {
  stubBank();
  const client = new QueryClient();
  const page = (continueQuiz: ReactNode) => (
    <QueryClientProvider client={client}>
      <ConfigureQuizPage
        onStart={vi.fn()}
        minigame={minigame}
        accountControl="Sign in"
        continueQuiz={continueQuiz}
      />
    </QueryClientProvider>
  );
  const { rerender } = render(page([])); // There are none.
  await settings(); // So the questions are loaded.

  rerender(page(undefined));

  expect(screen.getByText("Loading the questions…")).toBeInTheDocument();
  expect(screen.queryByRole("group")).not.toBeInTheDocument();
});

test("Enter still starts the quiz after a click on the options, and Space only scrolls the page", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  await openEverything(user);
  await user.click(sectionLine("Order"));

  expect(fireEvent.keyDown(document.body, { key: " " })).toBe(true); // Left to the browser.
  expect(onStart).not.toHaveBeenCalled();
  await user.keyboard("{Enter}");
  expect(onStart).toHaveBeenCalledOnce();
});

test("Enter doesn't start a quiz while a dialog is open", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage(<dialog open>A notice</dialog>);
  await settings();

  await user.keyboard("{Enter}");
  expect(onStart).not.toHaveBeenCalled();
  (screen.getByRole("dialog") as HTMLDialogElement).close();
  await user.keyboard("{Enter}");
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

test.each([
  ["Your history", "The history"],
  ["Your progress", "The progress"],
])("once there is a finished quiz, a link leads to %s", async (name, page) => {
  const user = userEvent.setup();
  stubBank();
  vi.mocked(readAttempts).mockResolvedValue([attemptMissing()]);
  renderPage();
  await settings();
  await user.click(await screen.findByRole("link", { name }));
  expect(screen.getByText(page)).toBeInTheDocument();
});

test("the way to sign out waits for the links next to it, so that it doesn't jump", async () => {
  stubBank();
  let found: (attempts: Attempt[]) => void = () => {};
  vi.mocked(readAttempts).mockReturnValue(
    new Promise((resolve) => (found = resolve)),
  );
  renderPage(undefined, minigame, "Sign out");
  await settings();
  expect(screen.queryByText("Sign out")).not.toBeInTheDocument();

  found([attemptMissing()]);
  const link = await screen.findByRole("link", { name: "Your progress" });
  expect(link.parentElement).toHaveTextContent(/Your progress.*Sign out$/);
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
