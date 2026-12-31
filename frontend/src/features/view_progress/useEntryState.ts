import { useState } from "react";

/**
 * Like `useState`, but the browser keeps the value with this page in its history. So after a link to a quiz, the
 * Back button finds the page as the visitor left it. Whoever comes to it by a link starts afresh.
 */
export function useEntryState<T>(
  name: string,
  initial: T,
): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(
    () => window.history.state?.[name] ?? initial,
  );
  return [
    value,
    (value) => {
      setValue(value);
      window.history.replaceState(
        { ...window.history.state, [name]: value },
        "",
      );
    },
  ];
}
