# 5T: Add a dark theme, and a footer with its button and two links

**Needs:** 5R
**Implements:** plan/spec/design.md
**Who:** agent; the owner reviews the change

## Goal
The site has only a light theme, and no place for links about the site itself. Afterwards it follows the device's light or dark setting. One icon in a new footer changes that, next to links to GitHub and LangChain Academy.

## Read first
- Completion notes of 5R
- plan/spec/design.md, and the rules in plan/spec/disclaimer.md
- `frontend/src/app/App.tsx` and `frontend/src/app/global.css`

## Decisions
The owner asked for a single icon without words that switches between dark, light and system. They compared three working copies of the site, and chose C:

| Mock-up | Where the button was |
|---|---|
| A | In the yellow line, next to the disclaimer |
| B | Beside the page's heading |
| **C** | At the bottom of the page, where a footer has room for links too |

- **The icon for "system" is an eclipse,** the moon inside the sun's rays. The owner suggested that, or the moon in front of the sun, which looked crowded at 24 px.
- **The first click always changes how the page looks.** So the order depends on the device: system, dark, light if it's light, and system, light, dark if it's dark.
- **A script in `index.html` puts the saved theme on the page** before anything is drawn. The app's own code runs later, so the page would flash white.
- **Every color gets a name with two values,** through CSS's `light-dark()`. Vite rewrites it for older browsers. The light values stay as they were.
- **The logo is drawn in the page.** It was an image file, which can't follow the button.
- **A click on the icon doesn't take the focus,** so the quiz's own keys go on working.
- **The links open a new tab,** so that a quiz stays where it is.

## Steps
1. Create the slice `src/features/choose_theme/`: `nextTheme` in `logic.ts`, and `ThemeButton.tsx`.
2. In `index.html`, add the script. The key in `localStorage` is `theme`.
3. In `global.css`, name every color, and add the styles of the footer and the button.
4. Add `SiteFooter.tsx` to `src/app/`, and show it in `App.tsx`, outside the router.
5. In `ConfigureQuizPage.tsx`, draw the logo in place of `logo.svg`.
6. Add an end-to-end test: the page follows the device, the button changes it, and after a reload the page is dark before the app's code runs.
7. Update plan/spec/design.md and plan/CONVENTIONS.md.

## Out of scope
- A line at the top for the history, sign-in and the study coach. plan/spec/design.md proposes it for 5G and 6D.
- A dark version of the browser tab's icon

## Done when
- `make check` and `make e2e` pass.
- In Chromium, Firefox and WebKit:
  - each click shows the next theme, a reload keeps it, and "system" follows the device
  - from 320 to 1280 px wide, nothing scrolls sideways, the banner stays on one line, and the footer is at the bottom
  - apart from the footer, the light theme looks as it did before
- In both themes, text has a contrast of at least 4.5:1, and borders have at least 3:1.

## Completion notes
- The lowest contrast is 5.3:1 for text (a disabled button) and 4.5:1 for borders, both in the light theme.
- Without the footer, 12 screens at 390 and 1280 px were the same as before in all three engines. Only the logo's round corners differ, in up to 22 pixels, by at most 6 of 255.
- The site makes no more requests than before, and its download grew from 188 to 190 kB.
- The end-to-end test fails without the script in `index.html`, and when a click on the icon takes the focus.
- Safari drew the arrows of the number field ("At most") on top of the banner. Longer pages would show that more often, so the banner now has a `z-index`.
- `<meta name="color-scheme">` isn't needed: during a slow load, Chromium went straight from the page before to the dark one.
- Checked in Playwright's builds of the three engines, not on an iPhone.
