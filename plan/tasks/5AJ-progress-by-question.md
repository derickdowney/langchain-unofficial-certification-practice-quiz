# 5AJ: Show progress by topic and with each question

**Needs:** 5AI
**Implements:** plan/spec/history.md, plan/spec/quiz-modes.md (the keys), plan/spec/design.md
**Who:** agent; the owner looks at the result

## Goal
On "Your progress", visitors can look at a single topic, and at every question with all the answers they have given to it. So they see which questions they have learned, and which have slipped back. The owner asked for this on 2026-12-23: a visitor should see "their progress and improvement with every question over time".

## Read first
- Completion notes of 5AI, 5I, 5AF and 5AH. This file was written before 5AI was done. Where a name here differs from its notes, use theirs.
- `frontend/src/features/view_progress/`, and in `frontend/src/features/review_results/` the files `ReviewResults.tsx`, `ReviewedQuestion.tsx` and `logic.ts`

## Decisions
The owner can change any of these. The list was tried in a throwaway drawing, in Chromium only.

- **One choice of topic changes the whole page:** the numbers, both charts and the list. It's a `<select>` above all of them, with "Every topic" first, and then each topic, indented as in the course. With a topic, the steps are only the quizzes that asked something in it, and the second chart has their scores in this topic alone.
- **Every question is one of five kinds,** by its answers:

  | Kind | Its answers |
  |---|---|
  | Improved | the latest is right, and an earlier one was wrong |
  | Always right | all are right |
  | Slipped back | the latest is wrong, and an earlier one was right |
  | Never right yet | all are wrong |
  | Not asked yet | there are none |

  The first two are the known questions, and the next two the missed ones. So these numbers add up to the ones above the charts, as long as the slider is at the latest quiz.
- **"Your questions", below the chosen quiz, starts with the kinds as radio buttons,** after "Every question", each with its number, e.g. "Improved 134". So visitors see how much has improved before they click anything. A kind without questions isn't there. The radio buttons have the number keys from 3 on.
- **Below them are the topics, nested as in the course,** each with "38 of 43" and a thin bar: a solid green part for the known questions, a dashed red one for the missed ones, and an empty outline for the others. The topics that hold questions are closed at first, and the ones above them are open. So the list starts as an overview of all topics.
- **Each question shows its text and its latest eight answers as ✓ and ✗,** the oldest at the left. It opens to show all of its answers, the newest first. Each has its date, and a link to that quiz.
- **The list is always about today.** The slider only moves the charts and their numbers. A list that changes with it would be hard to follow.
- **The `<select>`, the topics and the questions have no number keys,** as in "Review Results". Tab reaches them.

### Traps
- **Hundreds of questions take a moment to show,** because their texts are Markdown. Render a topic's questions only once it's open, as `ResultsPanel` does with its content.
- **A choice without questions:** if "Slipped back" is chosen, and the visitor then chooses a topic without any, that radio button would vanish while it's ticked. Go back to "Every question" then.
- **The step that was chosen may not be there any more** after a change of topic. Go to the latest one.
- **After a choice of topic, the `<select>` keeps the focus, and the number keys do nothing,** because `useShortcuts.ts` counts it as a text field. Let the numbers through there. It needs the other keys itself.
- **The marks need words for screen readers,** such as "wrong, right, right".

## Steps
1. `samePath` and `isWithin` are in `configure_quiz/logic.ts` and in `review_results/logic.ts`. This is their third user, so move them to `shared/question_bank/topics.ts`.
2. In `view_progress/logic.ts`, add the answers of each question over time, its kind, and the numbers for each topic. `knownOverTime` gets only the chosen topic's questions, and leaves out the quizzes that asked none of them.
3. Add the choice of topic and the list to the page, in files of their own.
4. Change `useShortcuts.ts` as described above, and style the new parts in `global.css`. The bars are 8 px high and never the only sign of anything.
5. Unit tests:
   - every kind, also for a question with one answer, and one that was right, then wrong, then right again
   - the numbers of the kinds add up to the ones above the charts at the latest quiz, for every topic
   - a topic changes the numbers, the steps, the scores and the list
   - the two traps with choices that vanish, and the number keys while the `<select>` has the focus
6. In `e2e/`, answer a question wrong in one quiz and right in the next one. It's then under "Improved", with both answers, and the link opens the right quiz.
7. Update the specs: history.md, quiz-modes.md (the list of keys) and design.md (what has no key).

## Out of scope
- Starting a quiz from this page. "Only the ones I got wrong" on the start page asks the missed questions again.
- Questions that the bank no longer has. They are still in the results of their quizzes.
- A search for questions (plan/spec/scope.md)

## Done when
- `make check` and `make e2e` pass.
- With some dozens of made-up quizzes in a browser, as in 5AI, the kind and the answers of ten random questions are the ones that the script counts itself.
- With the real questions and 200 quizzes, a change of topic or kind shows at once.
- In windows of 320, 390 and 720 px and in both themes, nothing scrolls sideways, also with a long question that has eight answers. Look at it in Chromium, Firefox and WebKit.
- The owner has seen it.

## Completion notes
_Not started._
