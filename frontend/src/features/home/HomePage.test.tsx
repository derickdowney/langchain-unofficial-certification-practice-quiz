import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { expect, test, vi } from "vitest";
import { HomePage } from "@/features/home/HomePage";
import { SITE_NAME } from "@/shared/disclaimer";

// jsdom has no IndexedDB, so these tests always download the bank.
const bank = { format: 1, version: "a", topics: [], questions: [{}, {}] };
const bankResponse = () => Response.json(bank);

const HINT =
  "Press Enter to start. Then answer with a choice's number, and press Enter for the next question.";

/** `alongside` is shown next to the page. Gives the `onStart` it was given. */
function renderPage(alongside?: ReactNode) {
  // retry: false, because the default retries would outlast the test's timeout.
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const onStart = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <HomePage onStart={onStart} continueQuiz={<p>Continue the quiz</p>} />
      {alongside}
    </QueryClientProvider>,
  );
  return onStart;
}

test("shows how many questions are ready", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => bankResponse()),
  );
  const onStart = renderPage();

  expect(screen.getByRole("heading", { name: SITE_NAME })).toBeInTheDocument();
  expect(screen.getByText("Continue the quiz")).toBeInTheDocument();
  expect(screen.getByText("Loading the questions…")).toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(await screen.findByText("2 questions ready")).toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Start quiz" }));
  expect(onStart).toHaveBeenCalledExactlyOnceWith(bank);
});

test("says when there are no questions, and offers no start", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ ...bank, questions: [] })),
  );
  renderPage();

  expect(
    await screen.findByText("There are no questions yet."),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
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
  expect(await screen.findByText("2 questions ready")).toBeInTheDocument();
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
  expect(onStart).toHaveBeenCalledExactlyOnceWith(bank);
});

test("Space starts it too, but not with Shift, Ctrl, Alt or Cmd, nor while a dialog is open", async () => {
  const user = userEvent.setup();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => bankResponse()),
  );
  const onStart = renderPage(<dialog open>A notice</dialog>);
  expect(await screen.findByText("2 questions ready")).toBeInTheDocument();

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
