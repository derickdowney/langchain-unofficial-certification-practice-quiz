import { useId, type ReactNode } from "react";

interface OptionSectionProps {
  name: string;
  /** What is chosen in it, in a few words, or "" for nothing. */
  chosen: string;
  hint?: string;
  open: boolean;
  /** Called when the visitor has opened or closed it, and at other times too. */
  onToggle: (details: HTMLDetailsElement) => void;
  children: ReactNode;
}

/** A group of practice options that opens and closes. While it's closed, its line says what is chosen in it. */
export function OptionSection({
  name,
  chosen,
  hint,
  open,
  onToggle,
  children,
}: OptionSectionProps) {
  const hintId = useId();
  return (
    <details
      className="option-section"
      open={open}
      onToggle={(event) => onToggle(event.currentTarget)}
    >
      <summary>
        {name}
        {!open && chosen && <span>: {chosen}</span>}
      </summary>
      <fieldset aria-label={name} aria-describedby={hint && hintId}>
        {hint && <p id={hintId}>{hint}</p>}
        {children}
      </fieldset>
    </details>
  );
}
