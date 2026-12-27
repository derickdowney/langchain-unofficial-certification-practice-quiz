# 5AF: Topics and questions in one panel, "Review Results"

**Needs:** 5AB, 5AD
**Implements:** plan/spec/quiz-modes.md, plan/spec/design.md
**Who:** agent; the owner looks at the result

## Goal
The questions of the review are inside their topics, and each topic opens and closes. The owner found the review "just a long list of text", and asked on 2026-12-23 for a tree by module, topic and subtopic. All of it is open at first, and only the choices are closed. They also wondered whether "Score per Topic" could be a part of it, under a name such as "Review Results".

## Read first
- Completion notes of 5AB and 5AD
- `frontend/src/features/review_results/`, `results` in `frontend/src/app/routes.tsx`, and the styles of the results in `frontend/src/app/global.css`

## Decisions
- **One panel instead of two,** "Review Results", closed until the visitor opens it. Each topic is a line with its score. Its questions are below it in quiz order, and keep their numbers from the quiz.
- **"Collapse all" closes every topic that has questions.** What is left is the old "Score per Topic", which fits on one screen of a phone. Without this button, someone who only wants the scores would have to close each topic by hand. It turns into "Expand all" once no question is in view.
- **A topic that holds the whole quiz isn't there,** because its score is the quiz's. As long as all questions are from one course, the tree starts with the modules. After a quiz on a single topic, only that topic is there.
- **Only the topics with questions have a color.** Above them, nearly every score would be red.
- **The topics are bold, and the questions lighter and one step further in.** Two other looks were drawn, with the topics on a gray band and with a smaller first line for each question. They add a block or a third text size to the page.
- **The keys count from the top:** 2 opens the panel, 3 is for "Collapse all", which is in the line of the title, and 4 stays with the checkbox. Tab goes from line to line, and Enter opens and closes it.

## Steps
1. In `logic.ts`, turn `scoreByTopic` into `resultsByTopic`, whose topics also have their questions, and add `onlyWrong`.
2. Join `TopicScores.tsx` and `QuestionList.tsx` into `ReviewResults.tsx`, with one question in `ReviewedQuestion.tsx`. Use it in `routes.tsx` and `AttemptRoute.tsx`.
3. Style the tree in `global.css`.
4. Unit tests, and the end-to-end tests that open the results.
5. Update plan/spec/quiz-modes.md, plan/spec/design.md and 5J.

## Out of scope
- The name of the current topic staying at the top of the window while its questions scroll by
- "Score per Section" after an exam, which stays above the panel

## Done when
- `make check` and `make e2e` pass.
- With all 194 questions, in Chromium, Firefox and WebKit: each topic has the same score as before, each question is in its topic, and not a word is missing.
- Closing and opening topics, the button and the checkbox work together in any order.
- The owner has seen it.

## Completion notes
- **"Collapse all" fits the topics on one screen:** in an iPhone-sized window (393 × 659 px), after an exam with 194 questions, the 12 topics are 492 px high. The whole page is 21,816 px long with every question, 5,823 with only the wrong ones, and 1,243 collapsed.
- **New names:** `ReviewResults` replaces `TopicScores` and `QuestionList`, and `ReviewedQuestion` is one question in it.
- **The questions are in a `memo`.** With all 194 on a CPU six times slower, a topic opens or closes in 17 ms, and in 190 without it. The panel opens in 0.27 s, as "Review Questions" did.
- **The browser reports more than the visitor's clicks.** `toggle` also comes after the first render and after "Collapse all", so the handler does nothing when the topic is already as the state says. Otherwise the page would jump to a topic that nobody has opened.
- **"Collapse all" also closes the topics that the checkbox hides.** The button's text follows what is in view, so it never does nothing, even if the visitor has closed every module by hand.
- Compared with the version before, in Chromium, Firefox and WebKit, after four different quizzes: each topic has the same score, each question is in its topic with the same words and marks, and the rest of the site looks the same. In 780 random presses per browser, what was on the screen was always what a simple model expected.
- What opens was in view from every starting position, in windows from 320 × 568 to 1280 × 800 px, and closing moved nothing. One exception is Chromium's own: a topic closed near the end of the page moves down with the shorter page, and back up when it opens again.
- The unit tests catch 22 of 22 deliberate mistakes.
- Checked in Playwright's builds of the three engines, not on an iPhone or with a screen reader.
