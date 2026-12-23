import { ThemeButton } from "@/features/choose_theme/ThemeButton";

/**
 * At the bottom of every page: what's about the site, not about the visitor or the quiz
 * (plan/spec/design.md). The links open a new tab, so that a quiz stays where it is.
 */
export function SiteFooter() {
  return (
    <footer className="site-footer">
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
