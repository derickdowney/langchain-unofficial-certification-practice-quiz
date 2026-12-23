# 5AH: Explain the right answer, and link to its sources

**Needs:** 2F, 5W, 5AF
**Implements:** plan/spec/question-bank.md, plan/spec/quiz-modes.md, plan/spec/design.md
**Who:** agent; the owner tries it together with the first explanations (8O)

## Goal
Whoever gets a question wrong learns why, without taking the course. Each question can have an explanation of its right answer, and links to the pages where that answer was checked. Both are behind a line "Explanation", below each answered question in Practice Mode, and in the results of both modes. An exam shows nothing until its results. The owner asked for this on 2026-12-23, after their brother, who knows nothing about LangChain, had tried the quiz.

This task builds it through every layer, from the question file to the page. The texts are content, so they are phase 8 tasks: 8O, 8P and 8Q.

## Read first
- Completion notes of 2D, 2F, 3A, 5F, 5W, 5AA and 5AF
- `backend/features/import_questions/` and `backend/features/get_question_bank/`
- `frontend/src/features/take_quiz/QuestionCard.tsx`, `frontend/src/features/review_results/` and `frontend/src/shared/ui/MarkdownText.tsx`

## Decisions
- **One explanation for each question.** It says why the right answer is right, and what the tempting wrong ones really are. One for each answer would be 778 texts, most of them saying the same.
- **As many sources as needed,** each on its own `source:` line, as before. A line is now a Markdown link with the page's title: `source: [Managed Agents: tools](https://docs.langchain.com/…)`. If a source is about just one of several right answers, its link can also stand inside the explanation.
- **Closed, until a click opens it.** From two looks, the owner first chose the one that was always open. After trying it on 2026-12-23, they wanted it hidden behind a line, so that only those who want to know more see more. It's closed again on every question.
- **Its key is E,** which also closes it. Up to nine choices can use up all the numbers. The focus stays on "Next question", so Enter still goes on. In the results it has no key, because every question has such a line.
- **Short.** The owner liked the tone of the five sample texts, but wanted them shorter than their 46 to 59 words.
- **"Next question" stays where it is when it opens.** On a computer, the explanation is below the button, which otherwise would move away from under the mouse. On a phone, the button is always at the bottom of the window, so the explanation comes before it, right below the choices.
- **After an answer, the page moves down to show the line,** as long as the marked choices stay in view. When it opens, the page moves again, just far enough to show all of it.
- **A question that has only sources** has the line "Learn more" instead, with its links. That's until 8Q, when every question has an explanation.
- **The links open a new tab,** like those in the footer, so that the quiz stays where it is. They have no key, because they lead away from the quiz. Tab reaches them.
- **Quizzes from before have it too.** The browser's copies of unfinished and finished quizzes hold the questions as they were then. The app takes the explanation and the sources from the current bank if the question there still has the same text and choices, and otherwise from the copy.
- **It belongs to the revision,** as the sources do. So the first import gives every question a new revision, which does no harm.
- **Optional for now.** Once every question has an explanation, 8Q makes it a rule.

## Steps
1. **The question file.** In `schema.py`, `E:` (or `explanation:`) starts the explanation. It comes after the answers, can have several lines, and there can be one. An `E:` below the `id` gets a message that says where it belongs. In `handler.py`, add it to `Question` and to the content hash.
2. **The database.** Add `explanation` (text, can be null) to `question_revisions`, with a migration. The import saves it.
3. **The API.** Add `explanation` and `sources` to each question in `get_question_bank`, and raise `BANK_FORMAT` to 2 there and in `frontend/src/shared/question_bank/bank.ts`. Both fields are optional in the browser, because older quizzes don't have them.
4. **The page.** One component, `frontend/src/shared/ui/Explanation.tsx`, for `QuestionCard` and `ReviewedQuestion`: a line "Explanation" that opens to the text, and to "Learn more:" with the links. In `MarkdownText`, every link opens a new tab. In `useShortcuts`, add the letter E, whatever the keyboard's layout.
5. **Older quizzes.** In `shared/question_bank/`, look up a question's current explanation, and use it in the quiz, on its results and in the history.
6. **Tests.** Unit tests for each layer. Give the 10 questions in `frontend/e2e/content/` an explanation and proper links, one of them with two. Test that the explanation is there, and closed, after an answer, after ← and in the results of both modes, and that an exam doesn't have it anywhere in the page.
7. **The docs.** `content/README.md` (the `E:` line and the new form of `source`), plan/spec/question-bank.md, plan/spec/quiz-modes.md and plan/spec/design.md. In plan/spec/scope.md, remove "A written explanation for each answer" from "Not planned for now".

## Out of scope
- The explanations of the real questions, and the titles of their sources (8O, 8P, 8Q)
- An error for a question without an explanation (8Q), and for a source without a title (8O)
- A trace for each click on a source

## Done when
- `make check` and `make e2e` pass.
- On a database with the bank from before, `make migrate` and `make import-questions` give each of the 194 questions a new revision, and none is added or retired. After the migration, the old code still serves the bank, because a deploy runs migrations first.
- A quiz that was started, and one that was finished, with the version before show the explanations after the update.
- In Chromium, Firefox and WebKit, in the window sizes of a phone and a computer: "Next question" is where it was before, and nothing else on the site looks different.
- The owner has tried it, with the 17 explanations of 8O.

## Completion notes
- **What is in view,** measured with all 194 questions and explanations of 30 to 37 words. In an iPhone-sized window (393 × 659 px), the line is in view after 93 to 95% of the answers, depending on the browser, and after 98 to 99% on a computer (1440 × 900). If the page didn't move for it, it would be 82% and 96%. On a very small phone (320 × 548), it's 64 to 69% instead of 22%. Once it's open, all of the text and the links are always in view, and so is "Next question".
- **What that costs:** on the iPhone-sized window, the page is where it was before this task after 134 of the 194 answers, and otherwise 29 px further (the median; at most 118 px).
- **On a phone, "Next question" is now always 12 px above the window's end.** Before, the page could reach its end first, and the button was up to 12 px higher after 17 of the 194 questions.
- **React passes a `toggle` event on to the elements around it,** although the browser doesn't. So a question in the results also hears when its explanation opens, and only moves the page for its own event.
- **In the page's order, the explanation comes after the button,** so that a screen reader and Tab go on from there. On a phone, the CSS (`order`) shows it above.
- **`withLatestExplanations`** (`shared/question_bank/explanations.ts`) compares the text and the choices by their IDs, in any order. What it returns is only shown. The saved quiz stays as it was.
- **Tests must use `BANK_FORMAT`,** not a number. Those that had `format: 1` written out all waited until their timeout.
- **The results open a little more slowly:** 0.4 s instead of 0.3 s with 194 questions, on a processor slowed down 4 times, because what is closed is in the page too. If the bank becomes much larger, add it only when it opens.
- **A long name or address breaks anywhere,** or it would make the page wider than a phone. In a deploy, the new code runs for a moment before the import, and the sources are then still addresses without a title.
- **The new tab can't reach the quiz:** browsers treat `target="_blank"` like `rel="noopener"`.
- Compared with the version before, in Chromium, Firefox and WebKit: 162 pictures of all other pages and of an exam were the same, and so was the place of everything else on an answered question. A quiz that was started and one that was finished in the old version explained their answers after the update, and the saved questions hadn't changed. The old backend code still served the bank after the migration.
- The unit tests catch 58 of 58 deliberate mistakes, and the end-to-end tests 15 of 15. Whether the marks stay in view is only caught there if the choices come up in the right order, but a unit test always catches it.
- **An end-to-end test from 5I was in a race:** it could press the history's key before the page had counted its keys again, and failed once. It now waits for the new number.
- Checked in Playwright's builds of the three engines, not on an iPhone or with a screen reader.
