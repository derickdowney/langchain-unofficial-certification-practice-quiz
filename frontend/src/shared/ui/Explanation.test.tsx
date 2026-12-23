import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import type { BankQuestion } from "@/shared/question_bank/bank";
import { Explanation } from "@/shared/ui/Explanation";

afterEach(() => {
  vi.restoreAllMocks();
});

const SOURCES = [
  "[Python: `print`](https://example.com/print)",
  "[Python: numbers](https://example.com/numbers)",
];

function renderExplanation(
  about: Pick<BankQuestion, "explanation" | "sources">,
  shortcut?: string,
) {
  const question: BankQuestion = {
    id: "q",
    revision_id: 1,
    type: "true_false",
    section: "build",
    topic: ["Course"],
    prompt: "`print(2 + 3)` shows 5.",
    choices: [],
    tags: [],
    ...about,
  };
  return render(
    <Explanation question={question} heading="h4" shortcut={shortcut} />,
  ).container;
}

/** What opens and closes it. */
const line = (name: string) => screen.getByRole("heading", { name, level: 4 });

const links = () =>
  screen
    .queryAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);

test("a click shows why, and a link to each source, which opens a new tab", async () => {
  const user = userEvent.setup();
  renderExplanation({
    explanation: "It shows the *result*.",
    sources: SOURCES,
  });
  const text = screen.getByText("result");
  expect(line("Explanation")).toBeVisible();
  expect(text).not.toBeVisible();

  await user.click(line("Explanation"));
  expect(text).toBeVisible();
  expect(text.tagName).toBe("EM");
  expect(screen.getByText("Learn more:")).toBeVisible();
  expect(links()).toEqual([
    ["Python: print", "https://example.com/print"],
    ["Python: numbers", "https://example.com/numbers"],
  ]);
  for (const link of screen.getAllByRole("link")) {
    expect(link).toBeVisible();
    expect(link).toHaveAttribute("target", "_blank");
  }

  await user.click(line("Explanation"));
  expect(text).not.toBeVisible();
});

test("the page moves to show what has opened, and stays when it closes", async () => {
  const user = userEvent.setup();
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
  renderExplanation({ explanation: "It just does.", sources: SOURCES });

  await user.click(line("Explanation"));
  expect(scroll.mock.contexts).toEqual([
    line("Explanation").closest("details"),
  ]);
  expect(scroll).toHaveBeenCalledWith({ block: "nearest" });

  await user.click(line("Explanation"));
  expect(scroll).toHaveBeenCalledOnce();
});

test("it shows its key where it has one", () => {
  const about = { explanation: "It just does.", sources: SOURCES };
  const summaryIn = (container: HTMLElement) =>
    container.querySelector("summary");

  const withKey = summaryIn(renderExplanation(about, "E"));
  expect(withKey).toHaveAttribute("aria-keyshortcuts", "E");
  expect(withKey).toHaveTextContent(/^EExplanation$/);

  const without = summaryIn(renderExplanation(about));
  expect(without).not.toHaveAttribute("aria-keyshortcuts");
  expect(without).toHaveTextContent(/^Explanation$/);
});

test("without an explanation, the links are behind a line that says so", async () => {
  const user = userEvent.setup();
  renderExplanation({ explanation: null, sources: SOURCES });
  expect(screen.queryByText("Explanation")).not.toBeInTheDocument();

  await user.click(line("Learn more"));
  expect(links()).toHaveLength(2);
  expect(screen.getByRole("link", { name: "Python: numbers" })).toBeVisible();
  expect(screen.getAllByText(/Learn more/)).toHaveLength(1);
});

test("without sources, nothing leads anywhere", () => {
  renderExplanation({ explanation: "It just does.", sources: [] });

  expect(screen.getByText("It just does.")).toBeInTheDocument();
  expect(screen.queryByText("Learn more:")).not.toBeInTheDocument();
});

test("a question from an older quiz has neither, and then nothing is there", () => {
  expect(renderExplanation({})).toBeEmptyDOMElement();
});
