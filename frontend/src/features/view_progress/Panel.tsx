import type { MouseEvent, ReactNode } from "react";
import { flushSync } from "react-dom";
import { useEntryState } from "@/features/view_progress/useEntryState";

interface PanelProps {
  /** Under which the browser's history keeps whether it's open. */
  name: string;
  openAtFirst: boolean;
  /** What is always there. A click on it opens and closes the rest. */
  line: ReactNode;
  children: ReactNode;
}

/**
 * A topic or a question in the list. What's in it is only there while it's open, because the texts of hundreds of
 * questions take a moment.
 */
export function Panel({ name, openAtFirst, line, children }: PanelProps) {
  const [open, setOpen] = useEntryState(name, openAtFirst);

  function toggle(event: MouseEvent<HTMLElement>) {
    event.preventDefault(); // Otherwise the browser toggles it too, which closes it again.
    const summary = event.currentTarget;
    flushSync(() => setOpen(!open));
    const content = summary.nextElementSibling;
    if (content) {
      // Near the end of the window, what opens would be below it, as if nothing had happened. So the page moves
      // just far enough to show the first line in a topic, or every answer to a question. But the line that was
      // clicked stays in view, also above a long list of answers.
      const firstLine = content.querySelector("summary, .not-asked");
      (firstLine ?? content).scrollIntoView({ block: "nearest" });
      summary.scrollIntoView({ block: "nearest" });
    }
  }

  return (
    <details open={open}>
      <summary onClick={toggle}>{line}</summary>
      {open && children}
    </details>
  );
}
