import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  FOUR,
  ONE,
  TWO,
  attemptMissing,
  bank,
  button,
  group,
  ids,
  minigame,
  most,
  openEverything,
  optionsLine,
  renderPage,
  sectionLine,
  settings,
  start,
  status,
  stubBank,
  tag,
  taggedBank,
  topic,
} from "@/features/configure_quiz/test-helpers";
import { readAttempts } from "@/shared/attempts/store";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";

vi.mock(import("@/shared/attempts/store"), () => ({ readAttempts: vi.fn() }));

beforeEach(() => {
  vi.mocked(readAttempts).mockReset().mockResolvedValue([]);
  minigame.onStart.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

test("a chosen topic changes the number, and half-ticks the topics above it", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  await openEverything(user);
  expect(group("Topics")).toHaveAccessibleDescription(
    "Leave all empty to practice every topic.",
  );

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
  expect(request?.settings?.topics).toEqual([ONE, TWO]); // Not the course.
  expect(ids(request)).toEqual(["q1", "q2", "q3"]);
});

test("a topic goes by its own name, also when it's the only one in its course", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  await openEverything(user);

  await user.click(topic(/^Topic Four/));
  expect(topic(/^Course B/)).toBeChecked();
  await user.click(sectionLine("Topics"));
  expect(sectionLine("Topics")).toHaveTextContent(/^Topics: Topic Four$/);
  await user.click(optionsLine());
  expect(optionsLine()).toHaveTextContent(/^Practice options: Topic Four$/);

  await user.click(start());
  expect(onStart.mock.lastCall?.[0].settings.topics).toEqual([FOUR]);
});

test("chosen tags change the number, the lines and the quiz", async () => {
  const user = userEvent.setup();
  stubBank(taggedBank);
  const onStart = renderPage();
  await settings();
  await openEverything(user);
  const tags = within(group("Tags"));
  expect(
    tags.getAllByRole("listitem").map(({ textContent }) => textContent),
  ).toEqual(["cli (1)", "mcp (2)", "skills (1)"]);

  await user.click(tag(/^skills/));
  expect(status()).toHaveTextContent(/^1 question$/);
  await user.click(sectionLine("Tags"));
  expect(sectionLine("Tags")).toHaveTextContent(/^Tags: skills$/);
  await user.click(sectionLine("Tags"));

  await user.click(tag(/^mcp/));
  expect(tag(/^mcp/)).toBeChecked();
  expect(tag(/^cli/)).not.toBeChecked();
  expect(status()).toHaveTextContent(/^3 questions$/);
  await user.click(sectionLine("Tags"));
  expect(sectionLine("Tags")).toHaveTextContent(/^Tags: 2 chosen$/);
  expect(optionsLine()).toHaveTextContent(/Practice options$/);
  await user.click(optionsLine());
  expect(optionsLine()).toHaveTextContent(/: 2 tags$/);
  await user.click(optionsLine());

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
  await openEverything(user);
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
  const user = userEvent.setup();
  stubBank();
  renderPage();
  await settings();
  await openEverything(user);
  expect(group("Topics")).toBeVisible();
  expect(screen.queryByRole("group", { name: "Tags" })).toBeNull();

  // The button doesn't wait for a section that isn't there.
  await user.click(sectionLine("Order"));
  await user.click(sectionLine("Topics"));
  expect(button("Collapse all")).toBeVisible();
  await user.click(sectionLine("Limit"));
  expect(button("Expand all")).toBeVisible();
});

test("the order and the most questions reach onStart", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  await openEverything(user);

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
  const options = [group("Order"), most(), group("Topics")];

  expect(optionsLine()).toHaveTextContent(/^Practice options$/);
  for (const option of options) {
    expect(option).not.toBeVisible();
  }
  expect(start()).toBeVisible();

  // Only the lines of the sections are there at first.
  await user.click(optionsLine());
  for (const name of ["Limit", "Order", "Topics"]) {
    expect(sectionLine(name)).toBeVisible();
  }
  for (const option of options) {
    expect(option).not.toBeVisible();
  }

  await user.click(button("Expand all"));
  for (const option of options) {
    expect(option).toBeVisible();
  }
  expect(topic(/^Topic One/)).toBeVisible();
  await user.click(topic(/^Topic One/));
  await user.click(screen.getByRole("radio", { name: /^By topic/ }));
  await user.type(most(), "2");
  await user.click(optionsLine());

  expect(most()).not.toBeVisible();
  expect(optionsLine()).toHaveTextContent(
    /^Practice options: Topic One, in course order, at most 2 questions$/,
  );
});

test("each section closes by itself, and then says what is chosen in it", async () => {
  const user = userEvent.setup();
  stubBank(taggedBank);
  renderPage();
  await settings();
  await openEverything(user);

  for (const name of ["Limit", "Order", "Tags", "Topics"]) {
    expect(sectionLine(name)).toHaveTextContent(new RegExp(`^${name}$`));
    expect(group(name)).toBeVisible();
    await user.click(sectionLine(name));
    expect(group(name)).not.toBeVisible();
    expect(sectionLine(name)).toHaveTextContent(new RegExp(`^${name}$`)); // Nothing is chosen.
  }

  await user.click(button("Expand all"));
  await user.click(screen.getByRole("radio", { name: /^By topic/ }));
  await user.click(topic(/^Topic One/));
  expect(sectionLine("Order")).toHaveTextContent(/^Order$/); // It's there to see.
  await user.click(sectionLine("Order"));
  await user.click(sectionLine("Topics"));
  expect(sectionLine("Order")).toHaveTextContent(/^Order: by topic$/);
  expect(sectionLine("Topics")).toHaveTextContent(/^Topics: Topic One$/);
  expect(group("Tags")).toBeVisible();

  for (const [typed, line] of [
    ["1", "Limit: 1 question"],
    ["2", "Limit: 12 questions"],
  ]) {
    await user.type(most(), typed);
    expect(sectionLine("Limit")).toHaveTextContent(/^Limit$/);
    await user.click(sectionLine("Limit"));
    expect(sectionLine("Limit").textContent).toBe(line);
    await user.click(sectionLine("Limit"));
  }

  // They stay as they are, whatever the visitor looks at in the meantime.
  await user.click(optionsLine());
  await user.click(optionsLine());
  await user.click(screen.getByRole("radio", { name: /^Exam Mode:/ }));
  await user.click(screen.getByRole("radio", { name: /^Practice Mode:/ }));
  expect(group("Topics")).not.toBeVisible();
  expect(group("Tags")).toBeVisible();
});

test("a topic hides the ones below it, and keeps its checkbox", async () => {
  const user = userEvent.setup();
  stubBank();
  renderPage();
  await settings();
  await openEverything(user);
  const [moduleA, moduleB] = screen.getAllByLabelText("Module 1"); // The triangles.

  await user.click(moduleA);
  expect(topic(/^Topic One/)).not.toBeVisible();
  expect(topic(/^Topic Two/)).not.toBeVisible();
  expect(topic(/^Module 1 \(3\)$/)).toBeVisible();
  expect(topic(/^Module 1 \(3\)$/)).not.toBeChecked();
  expect(topic(/^Topic Four/)).toBeVisible(); // The other course has a "Module 1" too.

  await user.click(topic(/^Module 1 \(3\)$/));
  expect(status()).toHaveTextContent(/^3 questions$/);
  expect(topic(/^Topic One/)).not.toBeVisible();
  await user.click(moduleA);
  expect(topic(/^Topic One/)).toBeVisible();
  expect(topic(/^Topic One/)).toBeChecked();

  // One with nothing below it has no triangle.
  expect(moduleB).toBeVisible();
  expect(screen.queryByLabelText("Topic Four")).toBeNull();
});

test("one button leaves only the lines of the sections, and another click opens everything", async () => {
  const user = userEvent.setup();
  stubBank(taggedBank);
  vi.mocked(readAttempts).mockResolvedValue([attemptMissing("q1")]);
  renderPage();
  await settings();
  await screen.findByRole("link", { name: "Your history" });
  await openEverything(user);
  await user.click(screen.getAllByLabelText("Module 1")[0]);

  await user.click(button("Collapse all"));
  for (const name of ["Limit", "Order", "Tags", "Topics"]) {
    expect(sectionLine(name)).toBeVisible();
    expect(group(name)).not.toBeVisible();
  }
  expect(topic(/^Only the ones I got wrong/)).toBeVisible();

  // The topics are as the visitor has left them. With one section open, there is something to close.
  await user.click(sectionLine("Topics"));
  expect(topic(/^Module 1 \(3\)$/)).toBeVisible();
  expect(topic(/^Topic One/)).not.toBeVisible();
  await user.click(button("Collapse all"));
  expect(group("Topics")).not.toBeVisible();

  await user.click(button("Expand all"));
  for (const name of ["Limit", "Order", "Tags", "Topics"]) {
    expect(group(name)).toBeVisible();
  }
  expect(topic(/^Topic One/)).toBeVisible();
});

test("the page moves only to show a section or a topic that the visitor has opened", async () => {
  const user = userEvent.setup();
  stubBank();
  renderPage();
  await settings();
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
  await openEverything(user);
  await user.click(button("Collapse all"));
  await user.click(button("Expand all"));
  await user.click(sectionLine("Topics"));
  await user.click(sectionLine("Order"));
  expect(scroll).not.toHaveBeenCalled();

  await user.click(sectionLine("Topics"));
  const [triangle] = screen.getAllByLabelText("Module 1");
  await user.click(triangle);
  expect(scroll).toHaveBeenCalledOnce();
  await user.click(triangle);
  expect(scroll.mock.contexts).toEqual([
    group("Topics").parentElement,
    triangle.closest("li"), // With its checkbox.
  ]);
  expect(scroll).toHaveBeenLastCalledWith({ block: "nearest" });
});

test("a number the browser refuses is in view again, and starts nothing", async () => {
  const user = userEvent.setup();
  stubBank();
  const onStart = renderPage();
  await settings();
  await openEverything(user);
  await user.type(most(), "0");
  await user.click(sectionLine("Order"));

  const limitLine = () => sectionLine("Limit");
  for (const lines of [[optionsLine], [limitLine], [limitLine, optionsLine]]) {
    for (const line of lines) {
      await user.click(line());
    }
    expect(most()).not.toBeVisible();

    await user.click(start());

    expect(most()).toBeVisible();
    expect(most()).toHaveFocus();
  }
  expect(onStart).not.toHaveBeenCalled();
  expect(group("Order")).not.toBeVisible(); // The other sections stay as they are.

  // Also right after a click, before the page has noticed that the panel is closed.
  fireEvent.click(optionsLine());
  expect(most()).not.toBeVisible();
  fireEvent.click(start());
  expect(most()).toBeVisible();
  expect(most()).toHaveFocus();
  await user.click(optionsLine()); // It still closes and opens.
  expect(most()).not.toBeVisible();
  await user.click(optionsLine());
  expect(most()).toBeVisible();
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

  // As on a phone: the first section ends below the top of the last row.
  vi.spyOn(
    HTMLDetailsElement.prototype,
    "getBoundingClientRect",
  ).mockReturnValue(new DOMRect(0, 0, 100, 100));
  await user.click(optionsLine());
  expect(scroll).toHaveBeenCalledOnce();

  // Back from Exam Mode they are still open, but the visitor is looking at the modes.
  await user.click(screen.getByRole("radio", { name: /^Exam Mode:/ }));
  await user.click(screen.getByRole("radio", { name: /^Practice Mode:/ }));
  expect(sectionLine("Limit")).toBeVisible();
  expect(scroll).toHaveBeenCalledOnce();
});

test("the questions of the last quiz that were wrong can be practiced on their own", async () => {
  const user = userEvent.setup();
  stubBank();
  vi.mocked(readAttempts).mockResolvedValue([attemptMissing("q1", "q3")]);
  const onStart = renderPage();
  await settings();
  await user.click(optionsLine());
  await user.tab(); // It's the first of the options.
  const box = screen.getByRole("checkbox", {
    name: "Only the ones I got wrong (2)",
  });
  expect(box).toHaveFocus();
  expect(box).not.toBeChecked();
  expect(status()).toHaveTextContent(/^4 questions$/);

  await user.keyboard(" ");
  expect(status()).toHaveTextContent(/^2 questions$/);
  await user.click(optionsLine());
  expect(optionsLine()).toHaveTextContent(/: the ones I got wrong$/);
  await user.click(optionsLine());

  // With a topic as well, a question must match both.
  await user.click(sectionLine("Topics"));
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

  expect(screen.queryByRole("checkbox", { name: /^Only the ones/ })).toBeNull();
  await user.tab();
  expect(sectionLine("Limit")).toHaveFocus();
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
