import { useState, type ReactNode } from "react";
import { nextTheme, type Theme } from "@/features/choose_theme/logic";

/** The sun, the moon, or an eclipse for "system": the moon inside the sun's rays. On a grid of 24 by 24. */
const ICONS: Record<Theme, ReactNode> = {
  light: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </>
  ),
  dark: <path d="M20.97 12.78A9 9 0 1 1 11.22 3.03A7 7 0 0 0 20.97 12.78z" />,
  system: (
    <>
      <path d="M21 12h1.2M18.36 18.36l.85.85M12 21v1.2M5.64 18.36l-.85.85M3 12H1.8M5.64 5.64l-.85-.85M12 3V1.8M18.36 5.64l.85-.85" />
      <path
        d="M18.06 13.29A6.2 6.2 0 1 1 10.71 5.94A5.2 5.2 0 0 0 18.06 13.29z"
        fill="currentColor"
        stroke="none"
      />
    </>
  ),
};

/** index.html has already put the saved choice on the page, before the first paint. */
function currentTheme(): Theme {
  const theme = document.documentElement.dataset.theme;
  return theme === "light" || theme === "dark" ? theme : "system";
}

/** One icon that shows the theme, and changes it: light, dark, or as the system says. */
export function ThemeButton() {
  const [theme, setTheme] = useState(currentTheme);

  function change() {
    const systemIsDark = matchMedia("(prefers-color-scheme: dark)").matches;
    const next = nextTheme(theme, systemIsDark);
    setTheme(next);
    document.documentElement.dataset.theme = next; // The colors in global.css follow it.
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Storage is blocked, so the choice lasts until the page is closed.
    }
  }

  const name = `Theme: ${theme}`;
  return (
    <button
      type="button"
      className="theme-button"
      aria-label={name}
      title={name}
      onClick={change}
      // A click leaves the focus where it was, so that the quiz's own keys go on working.
      onMouseDown={(event) => event.preventDefault()}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {ICONS[theme]}
      </svg>
    </button>
  );
}
