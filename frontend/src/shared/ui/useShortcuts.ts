import { useEffect } from "react";

/**
 * Makes the keys on screen work, on every page. A control names its keys in `aria-keyshortcuts`,
 * and shows the first one with a `KeyCap`. The key then does what a click on the control does.
 */
export function useShortcuts(): void {
  useEffect(() => {
    // On the whole window, so that the keys also work when nothing has the focus.
    window.addEventListener("keydown", pressControl);
    window.addEventListener("mousedown", leaveFocus);
    return () => {
      window.removeEventListener("keydown", pressControl);
      window.removeEventListener("mousedown", leaveFocus);
    };
  }, []);
}

/** What a closed panel hides: everything but its line. */
const CLOSED = "details:not([open]) > :not(summary)";

/** What a visitor types in, such as the number of questions. */
const TYPED_IN =
  "input:not([type=checkbox], [type=radio], [type=range]), select, textarea";

function pressControl(event: KeyboardEvent): void {
  if (event.defaultPrevented) {
    return; // Something else has used the key, such as a browser extension.
  }
  const key = keyOf(event);
  // An open dialog covers the page, so only its own controls count.
  const here =
    document.querySelector("dialog[open]") ?? document.querySelector("main");
  if (key === null || !here || !isFree(key, here)) {
    return;
  }
  // What is in a closed dialog or panel is part of the page too. Its controls don't count, or the key of
  // something on screen could press "Yes, delete it" without a question.
  const control = here.querySelector<HTMLElement>(
    `[aria-keyshortcuts~="${key}"]:not(:disabled, dialog:not([open]) *, ${CLOSED}, ${CLOSED} *)`,
  );
  if (control) {
    // Otherwise the browser acts on the key as well. After the Enter that submits an answer, it
    // would also press "Next question", which has the focus by then. Space would scroll the page.
    event.preventDefault();
    if (event.repeat) {
      return; // A key that is held down counts once.
    }
    // Nothing would seem to happen if it's off the screen, as at the end of an exam's long list.
    control.scrollIntoView({ block: "nearest" });
    control.click();
  }
}

/** The key's name in `aria-keyshortcuts`, or null if the page has no use for it. */
function keyOf(event: KeyboardEvent): string | null {
  // Keys held with Shift, Ctrl, Alt or Cmd belong to the browser. One that is part of typing a character,
  // as for Japanese, doesn't count.
  const { shiftKey, ctrlKey, altKey, metaKey, isComposing } = event;
  if (shiftKey || ctrlKey || altKey || metaKey || isComposing) {
    return null;
  }
  if (event.key === "Enter") {
    return "Enter";
  }
  if (event.key === " ") {
    return "Space";
  }
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    return event.key;
  }
  // 1 to 9 and E, from the character the key types or else from the key's place. Without Shift, the top
  // row of a French keyboard types & é " ' ( - è _ ç, and the E of a Russian one types у. The keypad
  // types digits only with Num Lock on: otherwise its keys are arrows.
  return (
    /^[1-9e]$/i.exec(event.key)?.[0].toUpperCase() ??
    /^(?:Digit|Key)([1-9E])$/.exec(event.code)?.[1] ??
    null
  );
}

/**
 * Whether the key is free to act on the page. It isn't while the focus is on a control outside
 * `here`, such as a link in the footer: speech input can set off single-key shortcuts that work
 * everywhere (WCAG 2.1.4). And a focused control keeps the keys that it uses itself, or one press
 * could act twice.
 */
function isFree(key: string, here: Element): boolean {
  const focused = document.activeElement;
  if (focused === null || focused === document.body) {
    return true; // Nothing has the focus, as after the disclaimer closes.
  }
  if (!here.contains(focused)) {
    return false;
  }
  if (focused.matches("a, button, summary")) {
    return key !== "Enter" && key !== "Space";
  }
  if (focused.matches("[type=checkbox], [type=radio]")) {
    return key !== "Space";
  }
  if (focused.matches("pre, [type=range]")) {
    return !key.startsWith("Arrow"); // A long line of code scrolls sideways, and a slider moves.
  }
  return !focused.matches(TYPED_IN);
}

/**
 * What holds on to the focus after a click, or gets it back when the dialog that it opened closes. The
 * other controls pass it on, as from an answer to "Next question". The questions to review aren't here:
 * without the browser's own action, nobody could select their text.
 */
const HOLDS_FOCUS = [
  "summary[aria-keyshortcuts]",
  "form details :is(summary, button)", // What opens and closes the practice options. Enter starts the quiz.
  "[aria-haspopup]",
  ":is(a, button):not([aria-keyshortcuts])",
].join();

/**
 * A click with the mouse doesn't give these the focus, as in Safari. Otherwise the next Enter would
 * press them again, and not the control that shows the key. The click also ends typing, as anywhere else.
 * Otherwise the next key would go into the number of questions, even if that is out of sight by then.
 */
function leaveFocus(event: MouseEvent): void {
  if (event.target instanceof Element && event.target.closest(HOLDS_FOCUS)) {
    event.preventDefault();
    document.querySelector<HTMLElement>(`:is(${TYPED_IN}):focus`)?.blur();
  }
}
