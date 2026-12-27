import type { MouseEvent } from "react";
import { ThemeButton } from "@/features/choose_theme/ThemeButton";

interface SiteFooterProps {
  /** Goes to another page of this site. */
  onOpen: (path: string) => void;
}

/**
 * At the bottom of every page: what's about the site, not about the visitor or the quiz
 * (plan/spec/design.md). The links to other sites open a new tab, so that a quiz stays where it is.
 */
export function SiteFooter({ onOpen }: SiteFooterProps) {
  // Outside the router (App), there is no <Link>. A plain link would load the whole site again, which
  // takes seconds when the server has been idle.
  function openAbout(event: MouseEvent) {
    const { metaKey, ctrlKey, shiftKey, altKey } = event;
    if (metaKey || ctrlKey || shiftKey || altKey) {
      return; // The browser opens a new tab or window, as with any link.
    }
    event.preventDefault();
    onOpen("/about");
  }

  return (
    <footer className="site-footer">
      <a href="/about" onClick={openAbout}>
        About
      </a>
      <a
        href="https://github.com/derickdowney/langchain-unofficial-certification-practice-quiz"
        target="_blank"
      >
        GitHub
      </a>
      <a href="https://academy.langchain.com/" target="_blank">
        LangChain Academy
      </a>
      <ThemeButton />
    </footer>
  );
}
