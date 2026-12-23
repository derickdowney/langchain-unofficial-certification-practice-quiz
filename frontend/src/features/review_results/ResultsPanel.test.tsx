import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { ResultsPanel } from "@/features/review_results/ResultsPanel";

afterEach(() => {
  vi.restoreAllMocks();
});

/** A panel, and the line that opens and closes it. */
function renderPanel() {
  render(
    <ResultsPanel title="More" shortcut="2">
      <p>The content</p>
    </ResultsPanel>,
  );
  return screen.getByText("More").closest("summary")!;
}

test("the content stays away until a visitor opens the panel, and leaves when it closes", async () => {
  const user = userEvent.setup();
  const line = renderPanel();
  expect(screen.getByRole("heading", { name: "More" })).toBeVisible();
  expect(screen.queryByText("The content")).not.toBeInTheDocument();

  await user.click(line);
  expect(screen.getByText("The content")).toBeVisible();

  await user.click(line);
  expect(screen.queryByText("The content")).not.toBeInTheDocument();
});

// The arrows of a practice quiz cover the last 64 pixels, and the first lines of a panel take 100.
test.each([
  ["stays put when its first lines are in view", 164, false],
  ["moves up when they would be below the window", 163, true],
])("a panel that opens %s", async (_name, room, moves) => {
  const user = userEvent.setup();
  const line = renderPanel();
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
  // jsdom has no layout, so this says where the line ends.
  vi.spyOn(line, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, window.innerHeight - room - 20, 100, 20),
  );

  await user.click(line);
  expect(scroll.mock.contexts).toEqual(moves ? [line.closest("details")] : []);

  scroll.mockClear();
  await user.click(line);
  expect(scroll).not.toHaveBeenCalled();
});
