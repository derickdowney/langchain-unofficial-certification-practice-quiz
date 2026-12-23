/** The key's name, as `aria-keyshortcuts` has it, e.g. "1" or "Enter". */
interface KeyCapProps {
  name: string;
}

/**
 * The key that presses a control, in a box before the control's name. Screen readers skip it: they
 * get the control's `aria-keyshortcuts`, which is also what makes the key work (`useShortcuts`).
 */
export function KeyCap({ name }: KeyCapProps) {
  return (
    <kbd className="key" aria-hidden="true">
      {name === "Enter" ? (
        // The sign on the key itself. Drawn, because not every font has it.
        <svg viewBox="0 0 24 24">
          <path d="M20 5v8H4M9 8l-5 5 5 5" />
        </svg>
      ) : (
        name
      )}
    </kbd>
  );
}
