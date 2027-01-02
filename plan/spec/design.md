# Design: how the site looks

The owner's priorities for the site: "sleek, minimal, easy to comprehend instantly, and fast". They come before any decoration, and nothing may distract from the quiz.

## The look
- **Plain:** dark text on white, or light text on near-black in the dark theme, in the visitor's own system font. Thin gray lines separate the parts of a page, and the main button is a solid block in the color of the text.
- **Few words.** Each choice on the start page is one short line, with only what a visitor needs to make it. The rest is in a panel, or shows later in the quiz. A list of topics is nested as in the course, so that no name is there twice.
- **What not everyone needs at once stays closed,** behind one line with a triangle: "Exam topics" and "Practice options" on the start page, "Explanation" below an answered question, and "Review Results" on the results. The two on the start page look the same, each right below its mode, and their lines always say what is chosen. In "Practice options", the sections are closed at first too, so that the visitor sees all of them at once. In "Review Results", the topics are open at first, but the questions and their explanations aren't, so that the visitor skims the questions without their choices. One button in these two, "Collapse all" or "Expand all", closes or opens everything in them together. All of the panels work the same way. Opening one moves the page only if the visitor wouldn't see what has opened.
- **A color always means something.** In a quiz, blue, green, red and amber show how each choice was answered. Yellow belongs to the disclaimer and to "Under construction", and in Exam Mode to a pass and the gold star.
- **No logo and no decoration.** The site's name is enough. Only the browser's tab has an icon.
- **One page is only for fun:** the minigame ([quiz-modes.md](quiz-modes.md#the-minigame)), which a gold star for every topic wins. Nothing else on the site moves by itself. Even so, it's made of what the site already has: the Enter key from its buttons, the red of a wrong answer, and thin gray lines. It has no sound. In a low window, as on a phone held sideways, its heading and its field are smaller, so that all of it is in view.
- **Nothing extra to load.** The site uses no web fonts, and has only two picture files: the browser tab's icon, of about 3 kilobytes, and the picture on the About page, of about 35, which no other page loads.
- **The site's name is large, on two lines:** "Unofficial LangChain", and below it "Certification Practice Quiz". The owner wants it big enough that it has to wrap. On a computer, it's 48 px high, because above that, a very wide font would need a third line. In a low window, as on a phone held sideways, it's smaller, and can be on one line.
- **The modes on the start page are between two thin lines.** "Start quiz" is below the second one. The site's name and the unfinished quizzes are above the first one.
- **Small on a phone.** The whole start page fits in a phone's window, until the visitor opens what belongs to a mode. On the smallest phones, only the footer is below the edge. Held sideways, every text keeps its size.
- **Nothing moves when it's about to be pressed.** In an account, an unfinished quiz from another device comes a moment after the page. So the start page always keeps the place for one of each mode, also when there is none. It does so without an account too, because the owner wants the page to be the same for everyone, signed in or not. And while the practice options are open, no choice makes the line above them higher: a text that is too long for it is cut off there, because the same is right below it.
- **On a phone, one row at the bottom of the window leads through the quiz:** the arrows at the left, and the button that goes on at the right, where the thumb is. It's in the same place for every question, and a longer question fades out above it. The footer comes after the window's end, so that its theme button isn't pressed by mistake. On a computer, the button stays right below the choices.
- **An explanation never pushes the button away when it opens.** On a computer, its line is below the button, and on a phone it's between the choices and the row. It opens to plain text in the page's own size. Its links are in the color of the text, underlined.
- **The last line of a question is a small gray link,** "Suggest a change to this question". It looks like the links in the footer, without a box or an icon, so that it doesn't distract from the quiz. On a phone, it's above the row too.
- Nothing copies LangChain's own look (see [disclaimer.md](disclaimer.md)).

## The keys
The owner wants the quiz to be "extremely, obviously, keyboard input driven". So every control of a question shows the key that presses it. No sentence explains them, because they look like the keys of a keyboard. Which key does what is in [quiz-modes.md](quiz-modes.md).
- **Only taking a quiz or an exam has keys.** At first every page had them, and the owner found that "too many numbers" (task 5AN). Of the start page's keys, only the ↵ on "Start quiz" is left, because the owner likes it.
- **A key looks the same everywhere:** a small box with a thicker lower edge, like a real key, always before the control's name. Enter is the sign ↵.
- **The arrows ← "Back" and → "Forward" have no box around them,** so that they don't compete with "Next question". They stay at the bottom left of the window while a long question scrolls away under them. Both are there from the first question on, so that nobody has to discover them.
- **A key fades while it does nothing,** as on "Submit" before a choice is ticked, and on "Forward" before the question has an answer.
- **Pressing a key brings its control into view,** so that the visitor sees what it does.
- **What leads away from a question has no key:** the links below an explanation, "Suggest a change to this question", the disclaimer's "Details", the links in the footer, and the theme button. Tab reaches all of them.
- **A touch screen shows no keys,** because there's most likely no keyboard. Only the choices of a question keep their numbers. The arrows stay too, without their names, because there the key itself is the button. → is only there on an earlier question. Otherwise it would be next to "Next question", and do the same.
- **A question about the quiz looks like a question of the quiz:** a sentence with its choices below it, as before an unfinished quiz, the history or an account is deleted. The harmless choice comes first, and has the focus. That's "No", except before quizzes move into an account: there, a "No" by mistake would leave the account without the visitor's stars.

## The marks of an exam
What an exam has won ([quiz-modes.md](quiz-modes.md#gold-stars-and-passes)) looks the same next to a topic on the start page and in the results.
- **A gold star stands alone, and the others are small rounded labels** in green, yellow or red. So a star is what stands out in a list of them. Three styles were drawn, and this one was the clearest.
- **Color is never the only difference:** a label also has ✓ or ✗ and its percentage. Screen readers get words, e.g. "passed with 83%".
- **The star is drawn, not a character,** because not every font has one. In the light theme it has a dark outline, because gold on white has almost no contrast.
- **The words about the minigame,** after the last star, stand in a box with a border in the star's color.
- **A mark is as high as a line of text,** so that the topics stay where they are when they win something. In a narrow window, one that no longer fits next to a long name goes to a second line.

## Light and dark
- **At first the page follows the device's setting.** One button in the footer changes that, and the browser remembers the choice.
- **The button is a single icon without words:** a sun, a moon, or for "system" an eclipse, which is the moon inside the sun's rays.
- **The first click always changes how the page looks.** So the order is system, dark, light on a light device, and system, light, dark on a dark one.
- **Every color has a light and a dark version,** under one name at the top of `frontend/src/app/base.css`. In both themes, text has a contrast of at least 4.5:1 with its background, and borders that matter have at least 3:1.

## The footer
A thin line at the bottom of every page, or of the window if the page is short. It holds what is about the site itself: links to the About page, to the site's code on GitHub and to LangChain Academy, and the theme button.
- **"About" leads to a very short page:** what the site is and why it exists, in the owner's own words, with a picture that they chose. It's behind a link so that the start page stays minimal. The disclaimer leads there too. The last part is about signing in: what an account keeps, and for somebody who is signed in, a small button that deletes it ([sign-in.md](sign-in.md#deleting-an-account)).
- "LangChain Academy" is in words. The site never uses LangChain's logo (see [disclaimer.md](disclaimer.md)).
- The links to other sites open a new tab, so that a quiz stays where it is. So do those below an explanation, and "Suggest a change to this question". "About" opens in the same tab, and the browser's Back button leads to the same question again.

## The history
- **A small link below "Start quiz" leads there.** The owner chose this row over a line at the top of every page. It only shows once there is a finished quiz, or one that could move into the account.
- **Each quiz in the list is one link of two lines,** so that it's easy to tap: at the left what it was about and when, and at the right its score. The chosen topics and tags stand alone, because "Practice quiz" in front of each would only repeat itself. Only an exam says what it was, as in "Exam: MCP".
- **"Clear history" is at the top right,** a small button with a thin border. There, it's on the screen however long the list is.
- **A past quiz looks just like the results right after it.** Below the heading, it also says which quiz it was, and when.
- **A small gray line below the list says where it's kept:** in the account, with its email address, or in the browser. Then it has a link to sign in too, and says what a browser's history lacks.
- **If this browser has quizzes that aren't in the account, a line above the list says how many,** with a small button that moves them. On a phone, the button is below it.
- **While an account's quizzes are loading for the first time on a device,** plain words say so. If that fails, there's a sentence and a button "Try again", as with the questions.

## The progress
Its link is next to the one to the history. The page starts with the choice of a topic, which changes everything below it. Then come two charts, one above the other, with a slider, and the list of questions. What they show is in [history.md](history.md#the-progress).
- **All three have the same steps, right below each other.** A thin upright line marks the chosen step in both charts, and the slider's handle is at its end.
- **In the first chart, the questions that were wrong are on top of the known ones.** The line at the top stands for all questions, so what is still empty hasn't been asked yet.
- **In the second one, each quiz is a dot:** a filled one for an exam, and a hollow one for a practice quiz.
- **Green and red are never the only difference,** because many people can hardly tell them apart. One line is solid and the other one dashed, and their numbers above the charts have ✓ and ✗.
- **Pointing at a chart only shows a step.** A click or a drag chooses it. Otherwise the mouse would choose other quizzes on its way to the link below.
- **Nothing jumps while the slider moves.** Each number has a place of its own.
- **The page's words say everything that the charts show,** so screen readers skip the charts, and get it all from the slider.
- **The list starts as an overview:** a line for each topic, with "38 of 43" and a thin bar in the look of the chart. It's solid green for the known questions, striped red for the missed ones, and empty for the others. A topic opens to its questions. If the visitor chooses a kind, such as "Slipped back (3)", its questions are there at once.
- **A question has a ✓ or ✗ above it for each of its latest eight answers,** the oldest at the left. It opens to show all of them, the newest first.
- **After a look at a quiz, the Back button finds the topic, the kind and what was open as they were.** Only the slider starts at the latest quiz again.

## Signing in and out
- **"Sign in" is in the row below "Start quiz",** after the links to the history and the progress. For a signed-in visitor, "Sign out" is in its place, and looks the same. The owner chose this place too over a line at the top of every page, from pictures. The study coach has no place yet.
- **The row also says why:** "Sign in to track your progress across devices." Only "Sign in" is a link, and the rest is gray. On a phone, the sentence has a line of its own below the two links. From pictures, the owner preferred it here to a place right below the site's name.
- **While it takes a moment, plain words say so:** "Signing you in…" in place of the settings, below the site's name, and "Signing out…" in place of the button.
- **If it didn't work, one sentence says so:** above the settings after signing in, and below the row after signing out. The first one looks like the notice in a quiz, and is gone on the next page. "Your account was deleted." is in the same place, and looks the same. So is "Your account is full. Clear your history to save more quizzes.", which is on the history page too, and stays until there is room.
- **After signing in, a dialog asks whether to move the quizzes in this browser into the account** ([history.md](history.md#from-the-browser-into-an-account)). One sentence says what there is, and names the gold stars: "There are 12 finished quizzes with 3 gold stars, and an unfinished exam." While they move, "Yes" says how many are left.

## The browser tab's icon
The Enter key, ↵, as it looks on "Start quiz": a quiz is taken with the keyboard, and this key goes on. It's `frontend/src/app/icon.png`. The same key is the logo where visitors sign in: on WorkOS's page and on GitHub's. It's white there in both themes. That file is only there: the tab icon, drawn larger.

It's the page's own key (`KeyCap.tsx`, and `.key` in `styles.css` next to it) in the light theme, at 8 times its size: 192 × 192 px. If that key changes, draw the icon again. The key is always light, with a gray border, so it stands out on light and dark tabs. An earlier icon had a thicker arrow, but the owner prefers the one on the page. It's a PNG because Safari shows no SVG icons before version 26.

## How it was chosen
In December 2026, the owner found the plain site bland, and compared working copies of it: three themes after old printing presses, and two mixes of a theme and the plain site. They still liked the plain one most, and chose it with the logo as its only addition (task 5R).

The logo, a Gothic "u", looked too much like Unreal Engine's. So the owner dropped it the same month, and chose the Enter key for the tab (task 5V).
