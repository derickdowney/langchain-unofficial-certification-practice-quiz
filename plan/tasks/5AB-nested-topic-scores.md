# 5AB: Nest the score per topic

**Needs:** 5E, 5Y
**Implements:** plan/spec/quiz-modes.md, plan/spec/design.md
**Who:** agent; the owner reviews the change

## Goal
On the results, "Score per Topic" is short and easy to read. The owner found it "super cluttered": every row had the whole path of its topic, so the same course and module were there again and again. They want the levels nested, and the section "collapsed by default", like "Review Questions".

## Read first
- Completion notes of 3F, 5E and 5Y
- plan/spec/quiz-modes.md and plan/spec/design.md
- `frontend/src/features/review_results/`, `results` in `frontend/src/app/routes.tsx`, and the styles of the results in `frontend/src/app/global.css`

## Decisions
- **One nested list,** from the course down to the subtopic, so that each name is there only once. It's in course order, without the topics that had no questions.
- **It replaces the two lists from 3F,** "Topics with Any Incorrect Answers" and "Topics with All Correct Answers". Nested, each of them would repeat the course and its modules. The colors now say the same: a topic with a wrong answer is red, and one without is green.
- **A topic with subtopics has the sum of their scores, and no color.** So the visitor also sees how each module went, and the red lines are the topics to study.
- **"Score per Section" stays open.** It has at most four short lines, and it's the point of an exam.
- **"Back to the start" is above both panels,** so that opening one doesn't push it away. It keeps its key, 1. "Score per Topic" gets 2, "Review Questions" 3 and its checkbox 4, because the numbers count from the top.
- **On a wide screen, the list isn't as wide as the page.** Otherwise each score would be far from its name.

## Steps
1. In `review_results/logic.ts`, let `scoreByTopic` return a tree: `{ name, correct, total, subtopics }[]`.
2. Make `ResultsPanel.tsx` out of the panel in `QuestionList.tsx`, with the props `title`, `shortcut` and `children`, and use it there.
3. Create `TopicScores.tsx`, which shows the tree in such a panel, and take the topics out of `ResultsSummary.tsx`. `results` in `routes.tsx` puts the three parts together.
4. Style the list and the panels in `global.css`.
5. Update the unit tests and `e2e/quiz.spec.ts`.
6. Update plan/spec/quiz-modes.md, plan/spec/design.md and 5G.

## Out of scope
- Topics that aren't in the course outline any more (5G)

## Done when
- `make check` and `make e2e` pass.
- With all 194 questions, in Chromium, Firefox and WebKit: each topic has the same score as before, and each sum is right.
- Both panels are closed at first, after an exam and after a practice quiz. What opens is in view in a window of any height, and nothing scrolls sideways at 320 px.

## Completion notes
- **Much shorter:** in a window the size of an iPhone 15's (659 px high), the results of all 194 questions went from 1387 px to 659 after a practice quiz, and from 1566 px to 694 after an exam. The open list has 68 words, and the two lists had 132.
- `ResultsPanel` moves the page if there are less than 100 px left below its line, which is enough for three topics or the first question's heading. The review used to measure that heading itself.
- A question whose topic isn't in `topics` still counts in the sums above it, but has no line of its own (5G).
- Checked in Chromium, Firefox and WebKit against the version before: the same score for each topic in five different quizzes, what opens is in view in 16 window heights from 300 to 900 px, and the rest of the page looks the same. The results of an exam show as fast as before. Quizzes started in the version before can be finished in this one.
- The unit tests catch 20 of 21 deliberate mistakes. The other one, a panel that the browser closes again at once, needs a real browser, and the end-to-end test catches it.
- Not checked on an iPhone or with a screen reader.
