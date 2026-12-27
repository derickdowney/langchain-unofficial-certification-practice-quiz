import type { MouseEventHandler } from "react";
import { ThemeButton } from "@/features/choose_theme/ThemeButton";

interface SiteFooterProps {
  /** For a click on a link to a page of this site. */
  openPage: MouseEventHandler<HTMLAnchorElement>;
}

/**
 * At the bottom of every page: what's about the site, not about the visitor or the quiz
 * (plan/spec/design.md). The links to other sites open a new tab, so that a quiz stays where it is.
 */
export function SiteFooter({ openPage }: SiteFooterProps) {
  return (
    <footer className="site-footer">
      <a href="/about" onClick={openPage}>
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
