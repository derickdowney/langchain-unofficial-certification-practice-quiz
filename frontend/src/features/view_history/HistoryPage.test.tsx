import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { HistoryPage } from "@/features/view_history/HistoryPage";
import type { Attempt } from "@/shared/attempts/attempt";
import { clearAttempts, readAttempts } from "@/shared/attempts/store";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";

vi.mock(import("@/shared/attempts/store"), () => ({
  readAttempts: vi.fn(),
  clearAttempts: vi.fn(),
}));

afterEach(() => {
  vi.resetAllMocks();
});

function attempt(id: string, changes: Partial<Attempt> = {}): Attempt {
  return {
    id,
    mode: "exam",
    settings: null,
    bank_version: "a",
    started_at: "2026-12-16T21:43:42.000Z",
    finished_at: "2026-12-16T21:50:00.000Z",
    answers: [
      { question_id: "q", revision_id: 1, selected: [0], correct: true },
    ],
    ...changes,
  };
}

/** Gives the `onClear` it was given. */
function renderPage() {
  const onClear = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/history"]}>
        <Routes>
          <Route
            path="/history"
            element={
              <HistoryPage
                onClear={onClear}
                signInLink={<a href="/elsewhere">Sign in</a>}
              />
            }
          />
          <Route path="*" element={<main>Another page</main>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return onClear;
}

const clearButton = () =>
  screen.queryByRole("button", { name: "Clear history" });

test("lists each quiz with what it was about, its score and its time, and leads to it", async () => {
  const topics = [["Course", "Module 1", "MCP"]];
  const [answer] = attempt("").answers;
  vi.mocked(readAttempts).mockResolvedValue([
    attempt("practice", {
      mode: "practice",
      settings: { ...DEFAULT_SETTINGS, topics, tags: ["cli"] },
      answers: [answer, { ...answer, correct: false }, answer],
    }),
    attempt("all", { mode: "practice", settings: DEFAULT_SETTINGS }),
    attempt("mcp", { settings: { ...DEFAULT_SETTINGS, topics } }),
    attempt("exam", { settings: DEFAULT_SETTINGS }),
    attempt("older", { finished_at: "2026-12-15T08:00:00.000Z" }),
  ]);
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  renderPage();
  expect(screen.getByRole("heading", { name: "Your history" })).toHaveFocus();
  // Or the browser's Back button would come back to the top of a long list.
  expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
  await screen.findByRole("list");

  const rows = screen.getAllByRole("listitem");
  // The time on screen depends on the language and the time zone of this machine.
  const parts = rows.map((row) => {
    const time = row.querySelector("time")!;
    const text = row.textContent.replace(time.textContent, "TIME");
    return [text, time.dateTime, row.querySelector("a")!.pathname];
  });
  expect(parts).toEqual([
    [
      "MCP, cli 66% TIME 2 of 3",
      "2026-12-16T21:50:00.000Z",
      "/history/practice",
    ],
    [
      "Practice quiz 100% TIME 1 of 1",
      "2026-12-16T21:50:00.000Z",
      "/history/all",
    ],
    ["Exam: MCP 100% TIME 1 of 1", "2026-12-16T21:50:00.000Z", "/history/mcp"],
    [
      "Exam: all topics 100% TIME 1 of 1",
      "2026-12-16T21:50:00.000Z",
      "/history/exam",
    ],
    [
      "Exam: all topics 100% TIME 1 of 1",
      "2026-12-15T08:00:00.000Z",
      "/history/older",
    ],
  ]);
  const note = screen.getByText(/^Kept in this browser only/);
  expect(note).toHaveTextContent(
    "Kept in this browser only. Safari deletes it after about a week without a visit. Sign in to keep it in an account.",
  );
  expect(within(note).getByRole("link")).toHaveTextContent(/^Sign in$/);
});

test("clearing the history asks first, and then says that it's empty", async () => {
  const user = userEvent.setup();
  vi.mocked(readAttempts).mockResolvedValue([attempt("a"), attempt("b")]);
  vi.mocked(clearAttempts).mockImplementation(async () => {
    vi.mocked(readAttempts).mockResolvedValue([]);
  });
  const onClear = renderPage();
  await screen.findByRole("list");
  await user.click(clearButton()!);
  const dialog = screen.getByRole("dialog", {
    name: "Are you sure you want to clear your history?",
  });
  expect(dialog).toHaveAccessibleDescription(
    "It has 2 quizzes, your stars, and the questions you got wrong.",
  );
  const [keep, clear] = within(dialog).getAllByRole("button");
  expect(keep).toHaveTextContent(/^No, keep it$/); // The first one gets the focus.
  expect(clear).toHaveTextContent(/^Yes, clear it$/);

  await user.click(keep);
  expect(dialog).not.toBeVisible();
  expect(onClear).not.toHaveBeenCalled();
  expect(clearAttempts).not.toHaveBeenCalled();
  expect(screen.getAllByRole("listitem")).toHaveLength(2);

  await user.click(clearButton()!);
  await user.click(clear);
  expect(await screen.findByText("Your history is empty.")).toBeVisible();
  expect(onClear).toHaveBeenCalledOnce();
  expect(clearAttempts).toHaveBeenCalledOnce();
  expect(screen.queryByRole("list")).not.toBeInTheDocument();
  expect(clearButton()).not.toBeInTheDocument();
  await vi.waitFor(() =>
    expect(screen.getByRole("heading", { name: "Your history" })).toHaveFocus(),
  );
});

test("the browser's own history can be cleared offline too", async () => {
  const user = userEvent.setup();
  vi.mocked(readAttempts).mockResolvedValue([attempt("a")]);
  renderPage();
  await screen.findByRole("list");
  onlineManager.setOnline(false);
  await user.click(clearButton()!);
  await user.click(screen.getByRole("button", { name: "Yes, clear it" }));

  await vi.waitFor(() => expect(clearAttempts).toHaveBeenCalledOnce());
  onlineManager.setOnline(true);
});

test("a quiz that the browser didn't delete is still there", async () => {
  const user = userEvent.setup();
  vi.mocked(readAttempts).mockResolvedValue([
    attempt("a", { mode: "practice", settings: DEFAULT_SETTINGS }),
  ]);
  renderPage();
  await screen.findByRole("list");
  await user.click(clearButton()!);
  // Only exams win stars.
  expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
    "It has 1 quiz, and the questions you got wrong.",
  );
  await user.click(screen.getByRole("button", { name: "Yes, clear it" }));

  await vi.waitFor(() => expect(readAttempts).toHaveBeenCalledTimes(2));
  expect(await screen.findByRole("list")).toBeVisible();
  expect(screen.getByRole("dialog", { hidden: true })).not.toBeVisible();
});

test("Tab shows the whole row, but a click doesn't move it away from the pointer", async () => {
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
  vi.mocked(readAttempts).mockResolvedValue([attempt("a")]);
  renderPage();
  const row = await screen.findByRole("link", { name: /^Exam/ });
  // Browsers know where the focus came from, but jsdom doesn't.
  const byKeyboard = vi.spyOn(row, "matches").mockReturnValue(false);

  row.focus();
  expect(byKeyboard).toHaveBeenCalledWith(":focus-visible");
  expect(scroll).not.toHaveBeenCalled();

  row.blur();
  byKeyboard.mockReturnValue(true);
  row.focus();
  expect(scroll.mock.contexts).toEqual([row]);
});

test("says when there is no finished quiz yet, but not while it's still looking", async () => {
  let answer: (attempts: Attempt[]) => void = () => {};
  vi.mocked(readAttempts).mockReturnValue(
    new Promise((resolve) => (answer = resolve)),
  );
  renderPage();
  expect(screen.getByRole("link")).toHaveTextContent("Back to the start");
  expect(screen.queryByText(/is empty/)).not.toBeInTheDocument();

  answer([]);
  expect(await screen.findByText("Your history is empty.")).toBeInTheDocument();
  expect(clearButton()).not.toBeInTheDocument();
  expect(screen.queryByText(/^Kept in/)).not.toBeInTheDocument();
});
