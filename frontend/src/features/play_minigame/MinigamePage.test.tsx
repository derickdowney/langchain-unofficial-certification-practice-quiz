import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CROSS_WIDTH, PLAYER } from "@/features/play_minigame/logic";
import { MinigamePage } from "@/features/play_minigame/MinigamePage";
import { readBestScore, saveScore } from "@/features/play_minigame/store";
import { recordAction } from "@/shared/telemetry";
import { useShortcuts } from "@/shared/ui/useShortcuts";

vi.mock(import("@/shared/telemetry"), () => ({ recordAction: vi.fn() }));

// The browser's frames, which come only when a test asks for one.
let now = 0;
let waiting = new Map<number, FrameRequestCallback>();

beforeEach(() => {
  now = 5000;
  waiting = new Map();
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    waiting.set(++id, callback);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => waiting.delete(id));
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.spyOn(Math, "random").mockReturnValue(0);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(recordAction).mockReset();
  localStorage.clear();
});

/** The next frame comes after so many milliseconds. */
function frame(milliseconds = 1000 / 60) {
  now += milliseconds;
  const due = [...waiting.values()];
  waiting.clear();
  act(() => due.forEach((callback) => callback(now)));
}

function frames(count: number) {
  for (let i = 0; i < count; i++) frame();
}

function StartPage() {
  return <main>The start page, with {useLocation().state?.mode} chosen</main>;
}

function renderPage() {
  renderHook(useShortcuts); // As App does.
  render(
    <MemoryRouter initialEntries={["/game"]}>
      <Routes>
        <Route path="/" element={<StartPage />} />
        <Route path="/game" element={<MinigamePage />} />
      </Routes>
    </MemoryRouter>,
  );
  return userEvent.setup();
}

const field = () => screen.getByRole("img");
/** What the transform of an element of the field moves it by. */
const moved = (element: Element) =>
  element
    .getAttribute("transform")!
    .match(/-?[\d.]+/g)!
    .map(Number);
const crosses = () =>
  [...field().querySelectorAll(".minigame-cross")].map(
    (sign) => moved(sign)[0],
  );
/** How high the player is above the ground. */
const height = () => 130 - PLAYER.size - moved(field().querySelector("g")!)[1];
const button = () => screen.getByRole("button");
const isOver = () => button().textContent === "Play again";

/** Jumps over so many ✗ from the start, and then runs into the next one. */
async function play(user: UserEvent, score: number) {
  await user.keyboard("{Enter}");
  let left = score;
  frame();
  for (let count = 0; !isOver(); count++) {
    expect(count).toBeLessThan(5000);
    const next = crosses().find((x) => x + CROSS_WIDTH >= PLAYER.x) ?? 400;
    if (left > 0 && height() === 0 && next < PLAYER.x + 60) {
      await user.keyboard("{Enter}");
      left--;
    }
    frame();
  }
}

/** The score, and the best one if there is any. */
const scores = () => screen.getByText(/^Score:/).textContent;

test("nothing moves before the first jump", async () => {
  renderPage();
  expect(
    screen.getByRole("heading", { name: "Jump over the wrong answers" }),
  ).toHaveFocus();
  const still = field().innerHTML;
  expect(crosses()).toEqual([340]);

  frames(60);
  expect(field().innerHTML).toBe(still);
  expect(button()).toHaveTextContent(/^Jump$/);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  expect(scores()).toBe("Score: 0");

  await userEvent.keyboard("{Enter}");
  frame(); // From this one on, the time counts.
  expect(crosses()).toEqual([340]);
  frame();
  expect(crosses()[0]).toBeLessThan(340);
});

test.each([
  ["Enter", (user: UserEvent) => user.keyboard("{Enter}")],
  ["Space", (user: UserEvent) => user.keyboard(" ")],
  // Before the button is up again.
  [
    "the mouse, on the field",
    (user: UserEvent) =>
      user.pointer({ keys: "[MouseLeft>]", target: field() }),
  ],
  [
    "the mouse, on the button",
    (user: UserEvent) =>
      user.pointer({ keys: "[MouseLeft>]", target: button() }),
  ],
  [
    "a finger",
    (user: UserEvent) => user.pointer({ keys: "[TouchA>]", target: field() }),
  ],
])("%s jumps at once", async (_name, press) => {
  const user = renderPage();
  await press(user);
  frames(5);
  expect(height()).toBeGreaterThan(30);
  expect(crosses()[0]).toBeLessThan(340);
});

test("one press is one jump, and the heading keeps the focus", async () => {
  const user = renderPage();
  await user.pointer({ keys: "[MouseLeft>]", target: button() });
  frames(40); // It's back on the ground.
  expect(height()).toBe(0);

  await user.pointer("[/MouseLeft]"); // Now the browser sends the click.
  frames(5);
  expect(height()).toBe(0);
  expect(screen.getByRole("heading")).toHaveFocus();
});

test.each(["{Enter>}", "[Space>]"])(
  "with the focus on the button, %s still jumps at once",
  async (key) => {
    const user = renderPage();
    await user.tab();
    await user.tab();
    expect(button()).toHaveFocus();
    await user.keyboard(key); // Not up again yet.
    frames(5);
    expect(height()).toBeGreaterThan(30);
    frames(35);
    expect(height()).toBe(0);
  },
);

test("the right button of the mouse doesn't jump", async () => {
  const user = renderPage();
  await user.pointer({ keys: "[MouseRight]", target: field() });
  frames(5);
  expect(crosses()).toEqual([340]);
});

test("the end says the score, and Enter plays again, but not right away", async () => {
  const user = renderPage();
  await play(user, 3);
  expect(screen.getByRole("status")).toHaveTextContent(/^Your score: 3$/);
  expect(scores()).toBe("Score: 3");
  expect(recordAction).toHaveBeenCalledExactlyOnceWith("game.finish", {
    "game.score": 3,
  });
  expect(readBestScore()).toBe(3);

  // The jump that came a little too late.
  now += 500;
  await user.keyboard("{Enter}");
  frames(3);
  expect(isOver()).toBe(true);

  now += 100;
  await user.keyboard("{Enter}");
  frames(5);
  expect(height()).toBeGreaterThan(30);
  expect(button()).toHaveTextContent(/^Jump$/);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  expect(scores()).toBe("Score: 0 · Best: 3");
  expect(recordAction).toHaveBeenCalledOnce();
});

test("only a better score is the new best", async () => {
  saveScore(2);
  const user = renderPage();
  expect(scores()).toBe("Score: 0 · Best: 2");

  await play(user, 2);
  expect(screen.getByRole("status")).toHaveTextContent(/^Your score: 2$/);
  expect(scores()).toBe("Score: 2 · Best: 2");
  now += 1000;
  await play(user, 4);
  expect(screen.getByRole("status")).toHaveTextContent(
    /^Your score: 4, a new best$/,
  );
  expect(scores()).toBe("Score: 4 · Best: 4"); // It has counted up along with the score.
  expect(readBestScore()).toBe(4);
  now += 1000;
  await play(user, 1);
  expect(screen.getByRole("status")).toHaveTextContent(/^Your score: 1$/);
  expect(scores()).toBe("Score: 1 · Best: 4");
  expect(readBestScore()).toBe(4);
});

test("a better score from another tab stays", async () => {
  const user = renderPage();
  saveScore(5);
  await play(user, 3);
  expect(readBestScore()).toBe(5);
});

test("a game without a point has no best score", async () => {
  const user = renderPage();
  await play(user, 0);
  expect(screen.getByRole("status")).toHaveTextContent(/^Your score: 0$/);
  expect(readBestScore()).toBeNull();
  now += 1000;
  await play(user, 0);
  expect(scores()).toBe("Score: 0");
});

test("where storage is blocked, the best score lasts as long as the page", async () => {
  for (const method of ["getItem", "setItem"] as const) {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
  }
  const user = renderPage();
  await play(user, 1);
  now += 1000;
  await play(user, 0);
  expect(scores()).toBe("Score: 0 · Best: 1");
});

test("after a while in another tab, it goes on where it was", async () => {
  const user = renderPage();
  await user.keyboard("{Enter}");
  frames(2);
  const [before] = crosses();
  frame(60_000);
  const [after] = crosses();
  expect(before - after).toBeCloseTo(12, 0); // As after 1/20 of a second.
});

test("a link leaves the game, also in the middle of it, and leads to Exam Mode", async () => {
  const user = renderPage();
  await user.keyboard("{Enter}");
  frames(10);
  expect(waiting.size).toBe(1);
  await user.click(screen.getByRole("link", { name: "Back to the start" }));
  expect(screen.getByText("The start page, with exam chosen")).toBeVisible();
  expect(waiting.size).toBe(0);
  expect(recordAction).not.toHaveBeenCalled();
});
