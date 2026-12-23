// The only copy of the wording (plan/spec/disclaimer.md). vite.config.ts also puts the name and
// the full disclaimer into index.html, for browser tabs, search results and link previews.
// This is the "under construction" wording, live until the owner says the site is done. Task 8L puts the normal one back.

export const SITE_NAME = "Unofficial LangChain certification practice quiz";

/** Below the name on the start page. */
export const SITE_STATUS = "Under construction";

/** In the banner on every page, where a phone has room for one short line. */
export const SHORT_DISCLAIMER = "Not affiliated with LangChain";

export const DISCLAIMER =
  "This website is free to use. " +
  "Its questions are based on LangChain Academy's content, not on the actual exam, " +
  "and are still under construction. " +
  "The website has no affiliation with LangChain or the certification exam.";
