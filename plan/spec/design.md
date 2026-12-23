# Design: how the site looks

The owner's priorities for the site: "sleek, minimal, easy to comprehend instantly, and fast". They come before any decoration, and nothing may distract from the quiz.

## The look
- **Plain:** dark text on white, in the visitor's own system font. Thin gray lines separate the parts of the start page, and the main button is solid black.
- **A color always means something.** Yellow belongs to the disclaimer and to "Under construction". In a quiz, blue, green, red and amber show how each choice was answered.
- **One decoration: the logo,** next to the site's name on the start page. Question and results pages have none.
- **Nothing extra to load.** The site uses no web fonts, and the logo is part of the app's own JavaScript. Only the browser tab's icon is a file of its own, of about half a kilobyte.
- **Small on a phone.** The site's name takes two lines next to the logo, so the modes and "Start quiz" are in view right away.
- Nothing copies LangChain's own look (see [disclaimer.md](disclaimer.md)).

## The logo
The Gothic letter "u", for "unofficial", drawn in square pixels, in white on a small black block. It's a letter from an old printing press in a modern form.

The file is `frontend/src/features/configure_quiz/logo.svg`. The letter is 16 × 17 of its pixels, on a block of 28 × 28, so it's sharpest at 28 px and its multiples. The site shows it at 56 px. The letter comes from the font Jacquard 24, whose license (the SIL Open Font License) allows logos.

**In the browser's tab** the logo would blur, because an icon there is only 16 px wide. So `frontend/src/app/icon.png` has the same letter with fewer pixels, from Jacquard 12, the same type family's font for small sizes. It's 10 × 8 cells on a block of 16 × 16. It's a PNG because Safari shows no SVG icons before version 26.

## How it was chosen
In December 2026, the owner found the plain site bland, and compared working copies of it: three themes after old printing presses, and two mixes of a theme and the plain site. They still liked the plain one most, and chose it with the logo as its only addition (task 5R).
