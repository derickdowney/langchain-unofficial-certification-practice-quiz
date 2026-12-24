import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { expect, test, vi } from "vitest";
import { useShortcuts } from "@/shared/ui/useShortcuts";

function Page({ children }: { children: ReactNode }) {
  useShortcuts();
  return children;
}

const button = (name: string) => screen.getByRole("button", { name });

/** Shows a page with a button for 1, one for Enter and Space, and `more`. */
function renderPage(more?: ReactNode, alongside?: ReactNode) {
  const pressed: string[] = [];
  render(
    <Page>
      <main>
        <button
          type="button"
          aria-keyshortcuts="1"
          onClick={() => pressed.push("One")}
        >
          One
        </button>
        <button
          type="button"
          aria-keyshortcuts="Enter Space"
          onClick={() => pressed.push("Go")}
        >
          Go
        </button>
        {more}
      </main>
      {alongside}
    </Page>,
  );
  return pressed;
}

test("a key does what a click on its control does", async () => {
  const user = userEvent.setup();
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
  const pressed = renderPage(
    <>
      <label>
        <input type="checkbox" aria-keyshortcuts="2" /> Two
      </label>
      <button
        type="button"
        aria-keyshortcuts="3"
        disabled
        onClick={() => pressed.push("Three")}
      >
        Three
      </button>
    </>,
  );

  await user.keyboard("1{Enter} ");
  expect(pressed).toEqual(["One", "Go", "Go"]);

  await user.keyboard("2");
  expect(screen.getByRole("checkbox")).toBeChecked();

  await user.keyboard("34"); // One is disabled, and the other has no control.
  expect(pressed).toHaveLength(3);

  // It may be off the screen, so each press also brings it into view.
  expect(scroll.mock.contexts).toEqual([
    button("One"),
    button("Go"),
    button("Go"),
    screen.getByRole("checkbox"),
  ]);
});

test.each([
  ["the 1 of the keypad", { key: "1", code: "Numpad1" }, ["One"]],
  ["the 1 key of a French keyboard", { key: "&", code: "Digit1" }, ["One"]],
  ["the keypad's 1 without Num Lock", { key: "End", code: "Numpad1" }, []],
  ["a letter", { key: "e", code: "KeyE" }, ["Explain"]],
  ["Dvorak's E, with Caps Lock on", { key: "E", code: "KeyD" }, ["Explain"]],
  ["the E key of a Russian keyboard", { key: "у", code: "KeyE" }, ["Explain"]],
  ["a letter that no control has", { key: "x", code: "KeyX" }, []],
  ["Shift and a letter", { key: "E", code: "KeyE", shiftKey: true }, []],
  ["Shift", { key: "Enter", shiftKey: true }, []],
  ["Ctrl", { key: "1", ctrlKey: true }, []],
  ["Alt", { key: "1", altKey: true }, []],
  ["Cmd", { key: "1", metaKey: true }, []],
  ["a key that types Japanese", { key: "Enter", isComposing: true }, []],
])("%s", (_name, press, expected) => {
  const pressed = renderPage(
    <button
      type="button"
      aria-keyshortcuts="E"
      onClick={() => pressed.push("Explain")}
    >
      Explain
    </button>,
  );

  // Prevented if the page acts, so that the browser doesn't act as well.
  expect(fireEvent.keyDown(document.body, press)).toBe(expected.length === 0);

  expect(pressed).toEqual(expected);
});

test("a key that is held down presses once, and the browser doesn't scroll with it either", () => {
  const pressed = renderPage();
  const press = (key: string, repeat: boolean) =>
    fireEvent.keyDown(document.body, { key, repeat });

  expect(press(" ", false)).toBe(false);
  expect(press(" ", true)).toBe(false);
  expect(press(" ", true)).toBe(false);
  expect(pressed).toEqual(["Go"]);
  expect(press("2", true)).toBe(true); // It has no control here.
});

test("a key that something else has used does nothing here", () => {
  const pressed = renderPage();
  const use = (event: Event) => event.preventDefault();
  document.body.addEventListener("keydown", use, { once: true });

  fireEvent.keyDown(document.body, { key: "1" });

  expect(pressed).toEqual([]);
});

test("a focused control keeps the keys that it uses itself", async () => {
  const user = userEvent.setup();
  const pressed = renderPage(
    <>
      <input type="checkbox" />
      <input type="number" />
    </>,
  );

  button("One").focus();
  await user.keyboard("{Enter} ");
  expect(pressed).toEqual(["One", "One"]); // The browser's own doing.
  await user.keyboard("1");
  expect(pressed).toHaveLength(3);

  screen.getByRole("checkbox").focus();
  await user.keyboard(" ");
  expect(screen.getByRole("checkbox")).toBeChecked();
  expect(pressed).toHaveLength(3);
  await user.keyboard("{Enter}");
  expect(pressed[3]).toBe("Go");

  screen.getByRole("spinbutton").focus();
  await user.keyboard("1");
  expect(screen.getByRole("spinbutton")).toHaveValue(1);
  expect(pressed).toHaveLength(4);
});

test("the arrow keys work, except on a code block, which scrolls sideways, and on a slider", async () => {
  const user = userEvent.setup();
  const back = vi.fn();
  const pressed = renderPage(
    <>
      <button type="button" aria-keyshortcuts="ArrowLeft" onClick={back}>
        Back
      </button>
      <pre tabIndex={0}>A long line of code</pre>
      <input type="range" />
    </>,
  );

  await user.keyboard("{ArrowLeft}{ArrowRight}");
  expect(back).toHaveBeenCalledOnce();

  screen.getByText("A long line of code").focus();
  await user.keyboard("{ArrowLeft}1{Enter}");
  screen.getByRole("slider").focus();
  await user.keyboard("{ArrowLeft}1{Enter}");
  expect(back).toHaveBeenCalledOnce();
  expect(pressed).toEqual(["One", "Go", "One", "Go"]); // Neither uses the other keys.
});

test("the keys rest while a control elsewhere on the page has the focus", async () => {
  const user = userEvent.setup();
  const pressed = renderPage(null, <a href="#elsewhere">Elsewhere</a>);

  screen.getByRole("link").focus();
  await user.keyboard("1{Enter}");

  expect(pressed).toEqual([]);
});

test("while a dialog is open, only its own keys work", async () => {
  const user = userEvent.setup();
  const accept = vi.fn();
  const pressed = renderPage(
    null,
    <dialog open>
      <button type="button" aria-keyshortcuts="Enter" onClick={accept}>
        Accept
      </button>
    </dialog>,
  );

  await user.keyboard("1{Enter}");

  expect(pressed).toEqual([]);
  expect(accept).toHaveBeenCalledOnce();
});

test("a key never presses what a closed dialog or a closed panel hides", async () => {
  const user = userEvent.setup();
  const hidden = (
    <button
      type="button"
      aria-keyshortcuts="2 3"
      onClick={() => pressed.push("Hidden")}
    >
      Hidden
    </button>
  );
  const pressed = renderPage(
    <>
      <dialog>{hidden}</dialog>
      <details>
        <summary aria-keyshortcuts="4" onClick={() => pressed.push("Line")}>
          Its line
        </summary>
        {hidden}
        <p>{hidden}</p>
      </details>
      <details open>
        <summary>An open panel</summary>
        <details>
          <summary>A closed one in it</summary>
          {hidden}
        </details>
        <button
          type="button"
          aria-keyshortcuts="5"
          onClick={() => pressed.push("Five")}
        >
          Five
        </button>
      </details>
      <button
        type="button"
        aria-keyshortcuts="2"
        onClick={() => pressed.push("Two")}
      >
        Two
      </button>
    </>,
  );

  await user.keyboard("2354");
  expect(pressed).toEqual(["Two", "Five", "Line"]);
});

test("a line that opens something keeps its text selectable, unless it has a key", () => {
  renderPage(
    <>
      <details>
        <summary aria-keyshortcuts="2">Options</summary>
      </details>
      <details>
        <summary>
          <p>What is 1 + 1?</p>
        </summary>
      </details>
    </>,
  );

  // False means that the browser does nothing: it neither moves the focus nor selects text.
  expect(fireEvent.mouseDown(screen.getByText("Options"))).toBe(false);
  expect(fireEvent.mouseDown(screen.getByText("What is 1 + 1?"))).toBe(true);
});

test("in a form, no line and no button of a panel keeps Enter from what it's for", async () => {
  const user = userEvent.setup();
  const pressed = renderPage(
    <form>
      <details open>
        <summary>Options</summary>
        <button type="button" aria-keyshortcuts="4">
          Collapse all
        </button>
      </details>
    </form>,
  );

  for (const control of [screen.getByText("Options"), button("Collapse all")]) {
    await user.click(control);
    expect(document.body).toHaveFocus();
    await user.keyboard("{Enter}");
  }
  expect(pressed).toEqual(["Go", "Go"]);
});

test("a click on a line or a button ends typing, and the keys work again", async () => {
  const user = userEvent.setup();
  const pressed = renderPage(
    <form>
      <details open>
        <summary>Options</summary>
        <input type="number" />
        <input type="range" />
        <button type="button">Reset</button>
      </details>
    </form>,
  );
  const number = screen.getByRole("spinbutton");

  for (const control of [button("Reset"), screen.getByText("Options")]) {
    await user.type(number, "5");
    await user.click(control);
    await user.keyboard("1");
  }
  expect(number).toHaveValue(55);
  expect(pressed).toEqual(["One", "One"]);

  // Nobody types in a slider. It keeps the focus, so that the arrow keys go on moving it.
  screen.getByRole("slider").focus();
  await user.click(button("Reset"));
  expect(screen.getByRole("slider")).toHaveFocus();
});

test("Enter doesn't repeat a click on something without a key", async () => {
  const user = userEvent.setup();
  const details = vi.fn();
  const pressed = renderPage(
    <button type="button" onClick={details}>
      Details
    </button>,
  );

  await user.click(button("Details"));
  expect(document.body).toHaveFocus();
  await user.keyboard("{Enter}");

  expect(details).toHaveBeenCalledOnce();
  expect(pressed).toEqual(["Go"]);
});
