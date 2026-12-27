import {
  useState,
  type ReactNode,
  type RefObject,
  type ToggleEvent,
} from "react";

export interface OptionsPanelProps {
  name: string;
  /** What is chosen in it, in a few words, or "" for nothing. */
  chosen: string;
  /** False while the other mode is chosen. The panel then keeps what was opened in it. */
  shown: boolean;
  /** At the right end of its line while it's open. */
  corner: ReactNode;
  /** The row with "Start quiz". On a phone, it covers the end of the window. */
  lastRow: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/** What goes with a mode, right below it. Both modes have such a panel, which is closed at first. */
export function OptionsPanel({
  name,
  chosen,
  shown,
  corner,
  lastRow,
  children,
}: OptionsPanelProps) {
  // Closed at first, so that the page starts out calm.
  const [open, setOpen] = useState(false);

  function toggle(event: ToggleEvent<HTMLDetailsElement>) {
    const panel = event.currentTarget;
    const justOpened = panel.open && !open; // Not when it's back from the other mode.
    setOpen(panel.open);
    const options = panel.querySelector("fieldset");
    const firstLine = panel.querySelector(".option-section, .topic-list label");
    const row = lastRow.current;
    if (!justOpened || !options || !firstLine || !row) {
      return;
    }
    // On a phone, the last row covers what has just opened, as if nothing had happened. Otherwise the
    // page stays put: the browser opens the panel by itself to show a topic that Ctrl+F found.
    if (
      firstLine.getBoundingClientRect().bottom > row.getBoundingClientRect().top
    ) {
      panel.scrollIntoView();
    }
    // The mouse leaves the focus alone (useShortcuts). From here, Tab goes to the first option.
    if (document.activeElement === document.body) {
      options.focus({ preventScroll: true });
    }
  }

  if (!shown) {
    return null;
  }
  return (
    <details className="options-panel" open={open} onToggle={toggle}>
      <summary>
        {name}
        {!open && chosen && (
          <>
            : <strong>{chosen}</strong>
          </>
        )}
      </summary>
      {corner}
      <fieldset tabIndex={-1} aria-label={name}>
        {children}
      </fieldset>
    </details>
  );
}
