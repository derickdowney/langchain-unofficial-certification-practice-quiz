# 5R: Put a one-letter logo next to the site's name, and settle the look

**Needs:** 5O, 5P
**Implements:** plan/spec/design.md
**Who:** agent. The owner picked the look from mock-ups, and asked the agent to push this task to `main`.

## Goal
The owner finds the site bland, but likes its plain look better than any theme they were shown. Afterwards it has one small sign of its own: a Gothic letter in square pixels, as a logo next to its name. The start page gets no taller and no slower, and every other page stays as it is.

## Read first
- Completion notes of 5O and 5P
- plan/spec/design.md
- `frontend/src/features/configure_quiz/ConfigureQuizPage.tsx`, and its styles in `frontend/src/app/global.css`

## Decisions
The owner compared working copies of the site, and chose E:

| Mock-up | What it was |
|---|---|
| A, B and C | Themes for the whole site, after old printing presses: movable type, a wood-type poster, and an early printed page set in pixels |
| D | The plain site, with "unofficial" as one large Gothic word on the start page |
| **E** | The plain site, with one Gothic letter as a logo |

- **The logo is an SVG file.** In the mock-up it was a letter of a web font, which would have to load first. Vite puts a file this small into the JavaScript, so it costs no request.
- **It's decoration,** so its `alt` is empty. The name next to it says all there is to say.
- **On a phone, the name is as large as two lines allow** in the room next to the logo: 22.5 px in a window of 390 px, and 17 px in one of 320 px. It was 24 px.
- **A thin line above the practice options replaces the box around them.** The last row has a line of its own, so the options now sit between two lines.

## Steps
1. Add `logo.svg` to `features/configure_quiz/`.
2. In `ConfigureQuizPage.tsx`, put the logo, the name and "Under construction" into a `<header>`.
3. In `global.css`, add the styles of the header and the logo, and change those of the name, the label and the practice options.
4. In `e2e/quiz.spec.ts`, check on the small phone that the logo is there and not broken.
5. Write plan/spec/design.md, and add it to the map in plan/spec/README.md. In plan/spec/scope.md and plan/CONVENTIONS.md, the visual design is no longer an open question.

## Out of scope
- An icon for the browser tab, which the site doesn't have. `logo.svg` could become one.
- The styling library, which is still an open question in plan/spec/scope.md

## Done when
- `make check` and `make e2e` pass.
- In Chromium, Firefox and WebKit, at 320 × 568, 390 × 664, 768 × 1024 and 1280 × 800 px:
  - the logo is next to the name, which takes two lines on the phones and one in the larger windows
  - nothing scrolls sideways, and "Start quiz" is no lower than before
- The start page makes no more requests than before.
- A question, an answered question and the results look exactly as before.
- With Tab and Shift+Tab, at 320 × 568 px, the control that has the focus is never under the banner or the last row.

## Completion notes
- The start page got shorter, because the name is smaller on a phone and the box around the options is gone. Measured in the three engines, which agree unless noted:

  | Window | First control at | "Start quiz" ends at |
  |---|---|---|
  | 320 × 568 px | 162 → 141 px | 556 → 519 px |
  | 390 × 664 px | 162 → 154 px | 513 → 484 px (Firefox: 537 → 508 px) |
  | 768 × 1024 and 1280 × 800 px | 172 → 168 px | 451 → 426 px |

- The page still asks for four files: the HTML, the CSS, the JavaScript and the questions. Together they grew by 0.3 kB, compressed.
- At 390 × 844 px, 14 pictures of questions, answers and results from both modes are identical to before, in each engine.
- With very wide system fonts, such as Verdana, the name takes three lines on a phone. With San Francisco (iPhone) and Roboto (Android) it takes two.
- The line of the practice options is 4 px wider than its text on both sides. Otherwise its focus ring would touch the text, now that there is no box around it.
- The new end-to-end check fails when the logo is missing, and when its file is broken.
- For 8L: without the "Under construction" label, the header needs `align-items: center`. A comment at `.site-status` says so.
