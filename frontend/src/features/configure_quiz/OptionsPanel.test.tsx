import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  examLine,
  group,
  mode,
  optionsLine,
  renderPage,
  sectionLine,
  settings,
  start,
  stubBank,
  topic,
} from "@/features/configure_quiz/test-helpers";
import { readAttempts } from "@/shared/attempts/store";

vi.mock(import("@/shared/attempts/store"), () => ({ readAttempts: vi.fn() }));

beforeEach(() => {
  vi.mocked(readAttempts).mockReset().mockResolvedValue([]);
  stubBank();
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** The panels of both modes, each with its line, what it says at first, and the first thing in it for Tab. */
const PANELS = [
  {
    name: "Exam topics",
    own: "Exam Mode",
    other: "Practice Mode",
    line: examLine,
    says: "Exam topics: none",
    first: () => topic(/^Course A/),
  },
  {
    name: "Practice options",
    own: "Practice Mode",
    other: "Exam Mode",
    line: optionsLine,
    says: "Practice options: no limit, shuffled, all topics",
    first: () => sectionLine("Limit"),
  },
] as const;

describe.each(PANELS)("$name", ({ name, own, other, line, says, first }) => {
  test("is right below its mode, and closed at first", async () => {
    const user = userEvent.setup();
    renderPage();
    await settings();
    await user.click(mode(own));

    const panel = line().closest("details");
    expect(mode(own).closest("label")!.nextElementSibling).toBe(panel);
    expect(line().textContent).toBe(says);
    expect(first()).not.toBeVisible();
    expect(start()).toBeVisible();

    await user.click(line());
    expect(line().textContent).toBe(says);
    expect(first()).toBeVisible();
    await user.click(line());
    expect(first()).not.toBeVisible();
  });

  test("belongs to its mode alone, and stays open while the other one is chosen", async () => {
    const user = userEvent.setup();
    renderPage();
    await settings();
    await user.click(mode(own));
    await user.click(line());

    await user.click(mode(other));
    expect(screen.queryByRole("group", { name })).toBeNull();
    await user.click(mode(own));
    expect(first()).toBeVisible();
  });

  test("when nothing has the focus, Tab goes to the first option", async () => {
    const user = userEvent.setup();
    renderPage();
    await settings();
    fireEvent.click(mode(own)); // Without the focus, as in Safari.
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    await user.click(line());
    expect(group(name)).toHaveFocus();
    expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
    await user.tab();
    expect(first()).toHaveFocus();
  });

  test("the page scrolls to it only when it opens behind the last row", async () => {
    const user = userEvent.setup();
    renderPage();
    await settings();
    await user.click(mode(own));
    const scroll = vi.spyOn(Element.prototype, "scrollIntoView");

    // jsdom has no layout: everything is at 0, so nothing covers anything.
    await user.click(line());
    await user.click(line());
    expect(scroll).not.toHaveBeenCalled();

    // As on a phone: the first line, a topic or a section, ends below the top of the last row.
    for (const { prototype } of [HTMLLabelElement, HTMLDetailsElement]) {
      vi.spyOn(prototype, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 100, 100),
      );
    }
    await user.click(line());
    expect(scroll.mock.contexts).toEqual([line().closest("details")]);

    // Back from the other mode it's still open, but the visitor is looking at the modes.
    await user.click(mode(other));
    await user.click(mode(own));
    expect(first()).toBeVisible();
    expect(scroll).toHaveBeenCalledOnce();
  });
});
