# 5S: Turn the logo into the browser tab's icon

**Needs:** 5R
**Implements:** plan/spec/design.md
**Who:** agent; the owner reviews the change

## Goal
The site has no icon, so its tab and its bookmarks show the browser's placeholder. Browsers also ask for `/favicon.ico` by themselves, and get a 404. Afterwards the tab shows the logo, and it's easy to find among many tabs.

## Read first
- Completion notes of 5R
- plan/spec/design.md
- `frontend/index.html`
- `FrontendCacheControl` in `backend/hosts/web.py`

## Decisions
Compared at the real size of a tab's icon:

| Idea | At 16 px |
|---|---|
| `logo.svg` as it is | Blurred: each of its 28 cells is only half a pixel wide |
| The same letter on a tighter block | Larger, but blurred too |
| **The letter that the same type family has for small sizes** | Sharp, and clearly the same "u" |

- **The letter comes from Jacquard 12,** which is Jacquard 24 redrawn for small sizes, with the same license. It is 10 × 8 cells on a block of 16 × 16.
- **One PNG for every browser.** Safari shows SVG icons only since version 26.
- **192 × 192 px,** so each cell is 12 px. A browser then shrinks it to 16, 32 or 48 px in whole steps, for normal, sharp and phone screens. It's 455 bytes, because it has only a few colors.
- **It's in `src/app/`, not in a `public/` folder.** Vite then puts it under `/assets/` with a hash in its name, and the server tells browsers to keep it for a year.

## Steps
1. Add `frontend/src/app/icon.png`, and link it in `index.html`.
2. In `e2e/quiz.spec.ts`, check that the link leads to a PNG.
3. Describe the icon in plan/spec/design.md.

## Out of scope
- An icon for a phone's home screen, and a web app manifest

## Done when
- `make check` and `make e2e` pass.
- The production server sends the built icon as `image/png`, and tells browsers to keep it.
- The icon is readable at 16 px in Chromium, Firefox and WebKit, on a light and a dark tab.

## Completion notes
- The built page links to `/assets/icon-<hash>.png`. The production server sends it as `image/png` and tells browsers to keep it for a year.
- Shrunk to 16 px by Chromium, Firefox and WebKit themselves, on normal, sharp and phone screens, it reads as the logo's "u" on a light and on a dark tab.
- The test browsers have no tab bar, so nobody has seen it in a real tab yet.
- Its corners are rounded more than the logo's (2 of 16 cells, not 2 of 28), or they'd look square at 16 px.
