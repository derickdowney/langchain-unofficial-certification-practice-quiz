# 5P: Shorten the site's name and the disclaimer, so that they leave room on a phone

**Needs:** 3I, 4A, 5O
**Implements:** plan/spec/disclaimer.md
**Who:** agent
**Branch:** `shorter-disclaimer`. The owner asked for this task to be committed and pushed without a review.

## Goal
On a phone, the site's name and the disclaimer fill most of the first screen. The owner likes what they say, but finds them too long. Afterwards they make the same points in fewer words, and the start page begins near the top of the screen. The name still says what the site is for, and that it isn't LangChain's.

## Read first
- Completion notes of 3I, 4A and 5O
- plan/spec/disclaimer.md
- `frontend/src/shared/disclaimer.ts`, `frontend/src/features/show_disclaimer/`, `ConfigureQuizPage.tsx`, and their styles in `frontend/src/app/global.css`

## Today's behavior
Measured in headless Chromium, set up as a phone for the first two:

| Window | Dialog | Banner | Title | First control at |
|---|---|---|---|---|
| 320 × 568 px | 522 px, and it scrolls | 124 px | 288 px | 471 px |
| 390 × 664 px | 618 px, and it scrolls | 100 px | 192 px | 351 px |
| 1280 × 800 px | 388 px | 76 px | 96 px | 266 px |

On the start page, the banner and the title say the same long sentence twice in a row.

## Decisions
No point is dropped:

| Text | Before | After |
|---|---|---|
| The site's name: title, browser tab, link previews and the dialog's heading | An unofficial LangChain certification practice quiz (under construction) | Unofficial LangChain certification practice quiz |
| Banner, on every page | The name again, and "Read the disclaimer" | Not affiliated with LangChain, and "Details" |
| Label below the title | None | Under construction |
| Dialog | 48 words | 35 words (see plan/spec/disclaimer.md) |

- **The banner says "Not affiliated with LangChain",** because those words make sense by themselves. Only the start page has the site's name as its title.
- **"Under construction" is on the start page and in the dialog,** and no longer in the banner or the browser tab.
- **"Unofficial LangChain practice quiz" would be shorter still.** It takes two lines on a phone too, though, and it no longer says that the quiz is about the certification.
- **The `disclaimer-accepted` key stays,** so nobody sees the dialog again: it makes the same points as before.

## Steps
1. In `src/shared/disclaimer.ts`, shorten `SITE_NAME` and `DISCLAIMER`, and add `SHORT_DISCLAIMER` for the banner and `SITE_STATUS` for the label. Change the root `README.md` by hand, and both versions of the wording in plan/spec/disclaimer.md.
2. Use them in `Disclaimer.tsx` and `ConfigureQuizPage.tsx`.
3. In `global.css`:
   - The banner is one line of small text, from edge to edge of the window. Its button is as tall as the banner, so that it's easy to tap.
   - The title is 1.5rem on a phone and 1.75rem on a laptop. The browser's own size was 2rem.
   - The dialog's text gets smaller on a phone, so that all of it fits in the window.
   - The `scroll-margin` values that keep things out from under the banner go from 8rem to 5rem, and to 4rem for the practice options.
4. Update the unit tests. Add an end-to-end test on a small phone: the dialog fits, the banner is small, and both modes are in view.
5. Add the label to what 8L removes (its line in the index).

## Out of scope
- The wording for the finished site, and `noindex` (8L)
- The rest of the visual design, which is an open question in plan/spec/scope.md

## Done when
- `make check` and `make e2e` pass, and `frontend/dist/index.html` has the new texts.
- In Chromium, Firefox and WebKit, at 320 × 568, 390 × 664 and 1280 × 800 px:
  - all of the dialog fits in the window, and Escape doesn't close it
  - the banner is one line from edge to edge, also after scrolling, and "Details" opens the dialog
  - the first control is in the top third of the window, and nothing scrolls sideways
- With Tab and Shift+Tab, at 320 × 568 and 375 × 667 px, the control that has the focus is never under the banner or the last row.

## Completion notes
- Measured as above:

  | Window | Dialog | Banner | Title | First control at |
  |---|---|---|---|---|
  | 320 × 568 px | 457 px | 37 px | 60 px | 162 px |
  | 390 × 664 px | 389 px | 37 px | 60 px | 162 px |
  | 1280 × 800 px | 341 px | 37 px | 35 px | 172 px |

- With Verdana, which is about as wide as fonts get, the banner takes two lines at 320 px (58 px), and the dialog still fits.
- The dialog's text is sized by the window's shorter side (`vmin`), so it also fits on a phone on its side.
- The banner's yellow reaches the edges of a wide window through its `box-shadow`, and its `clip-path` cuts off the part below. A focus ring around the button would be cut off too, so it's drawn inside.
- For 8L: `.site-status` has a negative margin, so the label and its rule can go without touching anything else.
- The start page is so much shorter that opening the practice options no longer scrolls at 375 × 667 px. The end-to-end test of that scrolling now uses 320 × 568 px.
- Six mistakes made on purpose, each in its own copy of the app, all failed a test.
- Found on the way, and not fixed here: in WebKit, the next question can open with its heading under the banner or above the window. It happened with 16 of 50 questions before this task and with 14 after it. 5Q fixes it.
