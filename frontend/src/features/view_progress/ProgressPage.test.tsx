import "fake-indexeddb/auto";
import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
import type { Attempt } from "@/shared/attempts/attempt";
import { readAttempts } from "@/shared/attempts/store";
import { saveBank } from "@/shared/question_bank/store";

vi.mock(import("@/shared/attempts/store"), () => ({ readAttempts: vi.fn() }));

/** Where the charts are in the window, as if jsdom had a layout. */
const LEFT = 100;
const WIDTH = 300;

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // Without a stored bank.
  vi.spyOn(SVGElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(LEFT, 0, WIDTH, 100),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

const BANK = bankWith(["Course"], {
  a: "Course",
  b: "Course",
  c: "Course",
  d: "Course",
});

/** The newest first, as in the browser's database. After them, 0, 1, 3 and 2 of the questions are known. */
const QUIZZES = [
  quiz("third", 18, { c: false }, "Tools"),
  quiz("second", 16, { b: true, c: true }, "MCP"),
  quiz("first", 14, { a: true, b: false }),
];

const charts = () => document.querySelector(".progress-charts")!;
/** Where the upright line is in each chart. */
const lines = () =>
  [...document.querySelectorAll(".chart-now")].map((line) =>
    line.getAttribute("x1"),
  );
/** An event of the mouse at a step, or between two. */
const at = (step: number) => ({
  clientX: LEFT + (WIDTH * step) / QUIZZES.length,
  pointerId: 1,
});

/** As when the visitor comes back to this tab after they have used another one. */
async function comeBackTo(quizzes: Attempt[]) {
  vi.mocked(readAttempts).mockClear().mockResolvedValue(quizzes);
  await act(async () => {
    window.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => expect(readAttempts).toHaveBeenCalledOnce());
  });
}

test("says how many questions the visitor knows now, and links to the latest quiz", async () => {
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  renderPage(QUIZZES, BANK);
  expect(screen.getByRole("heading", { name: "Your progress" })).toHaveFocus();
  // Or the browser's Back button would lose the place.
  expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
  await screen.findByRole("slider");

  expect(known()).toBe("You know 2 of 4 questions");
  expect(numbers()).toEqual([
    "2 right last time",
    "1 wrong last time",
    "1 not asked yet",
  ]);
  expect(slider()).toHaveValue("3");
  expect(slider()).toHaveAttribute("max", "3");
  expect(slider()).toHaveAccessibleName("Quiz");
  expect(quizLine()).toHaveTextContent(/^Practice quiz: Tools 0%, 0 of 1, /);
  expect(quizLine().querySelector("time")).toHaveAttribute(
    "datetime",
    "2026-12-18T12:30:00.000Z",
  );
  expect(document.querySelector(".progress-dates")).toHaveTextContent(
    `${day(14)}${day(18)}`,
  );
});

test("the slider goes back to any quiz, and to before the first one", async () => {
  renderPage(QUIZZES, BANK);
  await screen.findByRole("slider");

  slideTo(1);
  expect(known()).toBe("You knew 1 of 4 questions");
  expect(numbers()).toEqual([
    "1 right last time",
    "1 wrong last time",
    "2 not asked yet",
  ]);
  expect(quizLine()).toHaveTextContent(/^Exam: all topics 50%, 1 of 2, /);
  // A screen reader hears all of it, because it can't see the charts.
  expect(slider()).toHaveAttribute(
    "aria-valuetext",
    `Exam: all topics, ${day(14)}, 50%. You knew 1 of 4 questions, 1 wrong last time, 2 not asked yet`,
  );
  expect(charts()).toHaveAttribute("aria-hidden", "true");

  slideTo(0);
  expect(known()).toBe("You knew 0 of 4 questions");
  expect(quizLine()).toHaveTextContent(/^Before the first quiz$/);
  expect(slider().getAttribute("aria-valuetext")).toMatch(
    /^Before the first quiz\. You knew 0 of 4/,
  );

  slideTo(3);
  expect(known()).toBe("You know 2 of 4 questions");

  slideTo(2);
  expect(
    screen.getByRole("link", { name: "Practice quiz: MCP" }),
  ).toHaveAttribute("href", "/history/second");
});

test("the charts have a line for the known and one for all asked questions, and a dot for each quiz", async () => {
  renderPage(QUIZZES, BANK);
  await screen.findByRole("slider");
  const points = (name: string) =>
    document.querySelector(name)!.getAttribute("points");

  // Each corner is how far it is to the right in percent, and how far down of 4 questions.
  const thirds = [100 / 3, 200 / 3];
  expect(points(".chart-known")).toBe(
    `0,4 ${thirds[0]},3 ${thirds[1]},1 100,2`,
  );
  expect(points(".chart-missed")).toBe(
    `0,4 ${thirds[0]},2 ${thirds[1]},1 100,1`,
  );
  expect(points(".chart-known-area")).toBe(`${points(".chart-known")} 100,4`);
  expect(points(".chart-missed-area")).toBe(
    `${points(".chart-missed")} 100,2 ${thirds[1]},1 ${thirds[0]},3 0,4`,
  );

  const dots = () =>
    [...charts().querySelectorAll(":scope > svg:last-child circle")].map(
      (dot) => [
        dot.getAttribute("class"),
        dot.getAttribute("cx"),
        Number(dot.getAttribute("cy")),
      ],
    );
  expect(dots()).toEqual([
    ["chart-dot exam", `${thirds[0]}%`, 70.5], // 50%
    ["chart-dot", `${thirds[1]}%`, 20.5], // 100%
    ["chart-dot now", "100%", 120.5], // 0%
  ]);
  slideTo(1);
  expect(dots()[0][0]).toBe("chart-dot exam now");
  expect(dots()[2][0]).toBe("chart-dot");
});

test("pointing at the charts only shows a quiz, and a click chooses it", async () => {
  renderPage(QUIZZES, BANK);
  await screen.findByRole("slider");

  fireEvent.pointerMove(charts(), at(1.2));
  expect(known()).toBe("You knew 1 of 4 questions");
  expect(lines()).toEqual([`${100 / 3}%`, `${100 / 3}%`]);
  expect(quizLine()).toHaveTextContent(/^Exam/);
  expect(slider()).toHaveValue("3");
  expect(slider().getAttribute("aria-valuetext")).toMatch(/Tools/);

  fireEvent.pointerLeave(charts());
  expect(known()).toBe("You know 2 of 4 questions");
  expect(lines()).toEqual(["100%", "100%"]);

  fireEvent.pointerDown(charts(), at(1.8));
  expect(slider()).toHaveValue("3"); // Not yet: a finger may be about to scroll.
  fireEvent.pointerUp(charts(), at(1.8));
  expect(slider()).toHaveValue("2");
  expect(known()).toBe("You knew 3 of 4 questions");
  fireEvent.pointerLeave(charts());
  expect(known()).toBe("You knew 3 of 4 questions");

  // With another button of the mouse, nothing is chosen.
  fireEvent.pointerDown(charts(), { ...at(1), button: 2 });
  fireEvent.pointerUp(charts(), { ...at(1), button: 2 });
  expect(slider()).toHaveValue("2");
});

test("a drag goes on outside the charts, and ends at the first or the last quiz", async () => {
  const capture = vi
    .spyOn(Element.prototype, "setPointerCapture")
    .mockReturnValue();
  renderPage(QUIZZES, BANK);
  await screen.findByRole("slider");

  fireEvent.pointerDown(charts(), at(2));
  expect(capture).toHaveBeenCalledExactlyOnceWith(1);
  expect(capture.mock.contexts).toEqual([charts()]);
  fireEvent.pointerUp(charts(), at(-5));
  expect(slider()).toHaveValue("0");

  fireEvent.pointerUp(charts(), at(9));
  expect(slider()).toHaveValue("3");

  fireEvent.pointerDown(charts(), { ...at(2), button: 2 });
  expect(capture).toHaveBeenCalledOnce();
});

test("after a click on a chart, the arrow keys move the slider, and the page follows it", async () => {
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  renderPage(QUIZZES, BANK);
  await screen.findByRole("slider");
  fireEvent.pointerDown(charts(), at(1));
  fireEvent.pointerUp(charts(), at(1));
  expect(slider()).toHaveFocus();
  // The slider can be below the window, but the visitor is looking at the chart.
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });

  // The mouse is still there, and a small move of it shows that quiz.
  fireEvent.pointerMove(charts(), at(1));
  slideTo(2);
  expect(known()).toBe("You knew 3 of 4 questions");
});

test("when another tab finishes a quiz, the page goes on to it, unless the visitor has chosen one", async () => {
  renderPage(QUIZZES.slice(2), BANK);
  await screen.findByRole("slider");
  expect(known()).toBe("You know 1 of 4 questions");
  await comeBackTo(QUIZZES.slice(1));
  expect(slider()).toHaveValue("2");
  expect(known()).toBe("You know 3 of 4 questions");

  slideTo(1);
  await comeBackTo(QUIZZES);
  expect(slider()).toHaveAttribute("max", "3");
  expect(slider()).toHaveValue("1");
  expect(known()).toBe("You knew 1 of 4 questions");
});

test("the slider moves to the latest quiz if the chosen one is gone", async () => {
  renderPage(QUIZZES, BANK);
  await screen.findByRole("slider");
  slideTo(2);
  fireEvent.pointerMove(charts(), at(3)); // And so is the one under the mouse.
  await comeBackTo(QUIZZES.slice(2)); // Another tab has cleared the history, and finished one quiz.
  expect(slider()).toHaveValue("1");
  expect(known()).toBe("You know 1 of 4 questions");
});

test("before the first finished quiz, it says that the history is empty", async () => {
  renderPage([], BANK);
  expect(screen.queryByText(/is empty/)).not.toBeInTheDocument(); // It doesn't know yet.
  expect(await screen.findByText("Your history is empty.")).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Back to the start" }),
  ).toHaveAttribute("href", "/");
  expect(screen.queryByRole("slider")).not.toBeInTheDocument();
});

test("without the questions it says so, and a button tries again", async () => {
  const user = userEvent.setup();
  let respond: () => Promise<Response> = () => Promise.reject(Error());
  renderPage(QUIZZES, BANK, () => respond());
  expect(await screen.findByText("Loading the questions…")).toBeVisible();
  expect(
    await screen.findByText("The questions couldn't be loaded."),
  ).toBeVisible();

  respond = async () => Response.json(BANK);
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("slider")).toHaveValue("3");
});

test("offline, the browser's own copy of the questions is enough", async () => {
  await saveBank({ bank: BANK, etag: null });
  renderPage(QUIZZES, BANK, () => Promise.reject(Error()));
  await screen.findByRole("slider");
  expect(known()).toBe("You know 2 of 4 questions");
});
