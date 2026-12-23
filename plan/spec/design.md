# Design: how the site looks

The owner's priorities for the site: "sleek, minimal, easy to comprehend instantly, and fast". They come before any decoration, and nothing may distract from the quiz.

## The look
- **Plain:** dark text on white, or light text on near-black in the dark theme, in the visitor's own system font. Thin gray lines separate the parts of the start page, and the main button is a solid block in the color of the text.
- **A color always means something.** Yellow belongs to the disclaimer and to "Under construction". In a quiz, blue, green, red and amber show how each choice was answered.
- **One decoration: the logo,** next to the site's name on the start page. Question and results pages have none.
- **Nothing extra to load.** The site uses no web fonts, and the logo is part of the app's own JavaScript. Only the browser tab's icon is a file of its own, of about half a kilobyte.
- **Small on a phone.** The site's name takes two lines next to the logo, so the modes and "Start quiz" are in view right away.
- Nothing copies LangChain's own look (see [disclaimer.md](disclaimer.md)).

## The keys
The owner wants the quiz to be "extremely, obviously, keyboard input driven". So every control of the quiz shows the key that presses it, and a line under the site's name says how they work. Which key does what is in [quiz-modes.md](quiz-modes.md).
- **A key looks the same everywhere:** a small box with a thicker lower edge, like a real key, always before the control's name. Enter is the sign ↵.
- **It fades while it does nothing,** as on "Submit" before a choice is ticked.
- **Pressing it brings its control into view,** so that the visitor sees what it does.
- **What is about the site has no key:** the disclaimer's "Details", the links in the footer and the theme button. Neither have the single options in the "Practice options" panel, which Tab and the arrow keys reach.
- **A touch screen shows no keys,** because there's most likely no keyboard. Only the choices of a question keep their numbers.

## Light and dark
- **At first the page follows the device's setting.** One button in the footer changes that, and the browser remembers the choice.
- **The button is a single icon without words:** a sun, a moon, or for "system" an eclipse, which is the moon inside the sun's rays.
- **The first click always changes how the page looks.** So the order is system, dark, light on a light device, and system, light, dark on a dark one.
- **Every color has a light and a dark version,** under one name at the top of `frontend/src/app/global.css`. In both themes, text has a contrast of at least 4.5:1 with its background, and borders that matter have at least 3:1.

## The footer
A thin line at the bottom of every page, or of the window if the page is short. It holds what is about the site itself: links to the site's code on GitHub and to LangChain Academy, and the theme button.
- "LangChain Academy" is in words. The site never uses LangChain's logo (see [disclaimer.md](disclaimer.md)).
- The links open a new tab, so that a quiz stays where it is.

**Proposed, not built:** the visitor's own things get a line at the top of the page, in plain words: their history (5G), sign-in (6D) and later the study coach. It's hidden while a question is on screen. A hamburger menu would hide that these exist. Show the owner a picture before building it.

## The logo
The Gothic letter "u", for "unofficial", drawn in square pixels, in the page's color on a small block in the color of the text. So it's white on black, and in the dark theme black on white. It's a letter from an old printing press in a modern form.

`Logo` in `frontend/src/features/configure_quiz/ConfigureQuizPage.tsx` draws it as one shape, whose hole is the letter. The letter is 16 × 17 of its pixels, on a block of 28 × 28, so it's sharpest at 28 px and its multiples. The site shows it at 56 px. The letter comes from the font Jacquard 24, whose license (the SIL Open Font License) allows logos.

**In the browser's tab** the logo would blur, because an icon there is only 16 px wide. So `frontend/src/app/icon.png` has the same letter with fewer pixels, from Jacquard 12, the same type family's font for small sizes. It's 10 × 8 cells on a block of 16 × 16. It's a PNG because Safari shows no SVG icons before version 26.

## How it was chosen
In December 2026, the owner found the plain site bland, and compared working copies of it: three themes after old printing presses, and two mixes of a theme and the plain site. They still liked the plain one most, and chose it with the logo as its only addition (task 5R).
