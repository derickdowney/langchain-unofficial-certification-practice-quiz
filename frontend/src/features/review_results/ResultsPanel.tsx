import { useEffect, useRef, useState, type ReactNode } from "react";
import { KeyCap } from "@/shared/ui/KeyCap";

/** What must be in view once a panel is open: three topics, or the first question's heading. In pixels. */
const FIRST_LINES = 100;

/** The most that the arrows of a practice quiz cover at the end of the window, in pixels. */
const ARROWS_HEIGHT = 64;

interface ResultsPanelProps {
  title: string;
  /** The number key that opens and closes it. */
  shortcut: string;
  children: ReactNode;
}

/**
 * A part of the results for visitors who want more than the score. It's closed at first, and its content
 * is only there while it's open: an exam's hundreds of questions take a moment.
 */
export function ResultsPanel({ title, shortcut, children }: ResultsPanelProps) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDetailsElement>(null);
  const lineRef = useRef<HTMLElement>(null);

  // The line is often at the end of the window, and the panel would open below it, as if nothing had
  // happened. Otherwise the page stays put, or the line would move away from the mouse.
  useEffect(() => {
    const line = lineRef.current?.getBoundingClientRect();
    const end = window.innerHeight - ARROWS_HEIGHT;
    if (open && line && line.bottom + FIRST_LINES > end) {
      panelRef.current?.scrollIntoView();
    }
  }, [open]);

  return (
    <details ref={panelRef} className="results-panel" open={open}>
      <summary
        ref={lineRef}
        aria-keyshortcuts={shortcut}
        onClick={(event) => {
          event.preventDefault(); // Otherwise the browser toggles it too, which closes it again.
          setOpen(!open);
        }}
      >
        <KeyCap name={shortcut} />
        <h2>{title}</h2>
      </summary>
      {open && children}
    </details>
  );
}
