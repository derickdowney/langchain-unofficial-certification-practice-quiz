interface KeyCapProps {
  /** The key's name, as `aria-keyshortcuts` has it, e.g. "1" or "Enter". */
  name: string;
}

/** The signs on the keys themselves, on a grid of 24 by 24. Drawn, because not every font has them. */
const SIGNS: Record<string, string> = {
  Enter: "M20 5v8H4M9 8l-5 5 5 5",
  ArrowLeft: "M20 12H4M10 6l-6 6 6 6",
  ArrowRight: "M4 12h16M14 6l6 6-6 6",
};

/**
 * The key that presses a control, in a box before the control's name. Screen readers skip it: they
 * get the control's `aria-keyshortcuts`, which is also what makes the key work (`useShortcuts`).
 */
export function KeyCap({ name }: KeyCapProps) {
  return (
    <kbd className="key" aria-hidden="true">
      {name in SIGNS ? (
        <svg viewBox="0 0 24 24">
          <path d={SIGNS[name]} />
        </svg>
      ) : (
        name
      )}
    </kbd>
  );
}
