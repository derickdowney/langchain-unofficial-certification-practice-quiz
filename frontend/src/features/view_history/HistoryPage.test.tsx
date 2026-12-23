import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { HistoryPage } from "@/features/view_history/HistoryPage";
import type { Attempt } from "@/shared/attempts/attempt";
import { readAttempts } from "@/shared/attempts/store";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";
import { useShortcuts } from "@/shared/ui/useShortcuts";

vi.mock(import("@/shared/attempts/store"), () => ({ readAttempts: vi.fn() }));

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

function renderPage() {
  renderHook(useShortcuts); // As App does.
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/history"]}>
        <Routes>
          <Route path="/history" element={<HistoryPage />} />
          <Route path="*" element={<main>Another page</main>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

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
    attempt("exam", { finished_at: "2026-12-15T08:00:00.000Z" }),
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
      "2MCP, cli 66% TIME 2 of 3",
      "2026-12-16T21:50:00.000Z",
      "/history/practice",
    ],
    [
      "3Practice quiz 100% TIME 1 of 1",
      "2026-12-16T21:50:00.000Z",
      "/history/all",
    ],
    ["4Exam 100% TIME 1 of 1", "2026-12-15T08:00:00.000Z", "/history/exam"],
  ]);
  expect(screen.getByText(/^Kept in this browser only/)).toBeInTheDocument();
});

test("1 goes back to the start, 2 to 9 open the newest eight, and the others have no key", async () => {
  const user = userEvent.setup();
  const ids = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
  vi.mocked(readAttempts).mockResolvedValue(ids.map((id) => attempt(id)));
  renderPage();
  await screen.findByRole("list");

  expect(
    screen
      .getAllByRole("link")
      .map((link) => link.querySelector("kbd")?.textContent),
  ).toEqual([
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    undefined,
    undefined,
  ]);
  await user.keyboard("9");
  expect(screen.getByText("Another page")).toBeInTheDocument();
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
  expect(screen.queryByText(/finished a quiz/)).not.toBeInTheDocument();

  answer([]);
  expect(
    await screen.findByText("You haven't finished a quiz yet."),
  ).toBeInTheDocument();
  expect(screen.queryByText(/^Kept in/)).not.toBeInTheDocument();
});
