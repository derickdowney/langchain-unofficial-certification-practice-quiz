# 6M: Go on with a quiz on another device

**Needs:** 6G
**Implements:** plan/spec/history.md, plan/spec/quiz-modes.md
**Who:** agent; the owner looks at the result
**Status:** ready

## Goal
A signed-in user starts a quiz on their phone and goes on with it on their laptop, at the first question without an answer. Two devices with the same quiz never lose or change an answer.

## Good to know
- **The rules** are in history.md, "On another device". Two tabs already follow the same ones, in `frontend/src/features/take_quiz/logic.ts`: `isAhead(saved, mine)`, `otherTabNotice` and `showsNotice`. `useSavedQuiz` applies them.
- **`GET /api/attempts` has the unfinished quizzes already,** and every answer sent gives back all answers that the account has (6E, 6F). So this needs no new request. Until now, the page throws both away: `loadHistory` in `shared/attempts/accountHistory.ts` keeps only the finished quizzes, and `sendQuiz` in `shared/account/send.ts` doesn't look at the answer.
- **A `Quiz` holds whole questions,** with the choices in the order shown. An attempt holds only `revision_id` and `choice_order`. `loadNewQuestions` in `accountHistory.ts` finds the questions that the store `revisions` doesn't have yet, and `topics` comes from the bank.
- **The notes in the store `unsent`** come from `noteChange` in `take_quiz/store.ts`: one for each quiz with a new answer, and one for each unfinished quiz that was deleted or replaced. `sendQuiz` sends a quiz as a whole after a 404. Here that has to change.
- **Everything of an account runs in turn** (`inTurn` in `send.ts`), also the load. So nothing changes the account from this page while the list is on its way, but the visitor can take a step, and another tab can send one.
- **An unfinished quiz from before 6G has no note,** and gets to the account only with its next answer. By the rules below, the load would delete it. Only the owner has an account so far: ask them whether there is one.
- **`position` is the current question,** and may already have an answer, as long as the visitor hasn't clicked "Next question".
- **`keepResults`** keeps the results of a finished quiz on the screen, whatever happens elsewhere.
- **`QUIZ_FORMAT` stays 4.** A higher one would throw away every visitor's unfinished quiz.

## Decisions
- **After each load (6G), one unfinished quiz for each mode is chosen:** the one in the account that was started last. It replaces the browser's copy, except in these cases:
  - It's the same quiz, and the copy has as many answers. Then the copy stays, with its `position`.
  - The copy was started later, and has a note in `unsent`. Then it stays.
- **A copy that isn't among the account's unfinished ones,** and has no note, was finished or deleted elsewhere. So it goes. If it was finished, it's in the history.
- **But a copy with an answer to every question stays.** For the account it's finished since the last answer (6E), and here only "See results" is left. Without this exception, a reload at that moment would lead to the start page.
- **A quiz from the account starts at its first question without an answer,** with an `Attempt` turned into a `Quiz` by a pure function, the reverse of `toAttempt`.
- **When an answer comes back with more or other answers than the page has,** the page goes on with the account's: they were first. If the first of them that differs is question 100, it says "An answer was already submitted for question 100 on another device."
- **If the account doesn't have the quiz any more (404),** the page loads once. Is there a newer one in the same mode? Then it goes on with that one, and the note of the older one goes: "You started this quiz on another device. It replaced the one that was open here." Otherwise the visitor is answering a quiz that they deleted elsewhere, and it's saved again as a whole.
- **`otherTabNotice` gets the place as an argument:** "in another tab" or "on another device".
- **Starting a new quiz** already deletes the older one of its mode from the account (6G), after the same question as today. A quiz that this browser doesn't know about stays in the account, and is offered once the later one is finished or deleted.
- **Nothing that the visitor is about to press moves when the load ends.** On a device's first visit, the place of the row "Continue …" is kept free until then. Look at it with a slow API, and show the owner.

## Steps
1. `toQuiz(attempt, questions, topics)` in `take_quiz/logic.ts`, and the choice for each mode, both as pure functions with tests.
2. Apply them after the load, through `useSavedQuiz`, so that an open tab follows too.
3. Compare each answer's response with the page's quiz. Handle the 404.
4. The start page during a device's first load.
5. Unit tests:
   - every case under *Decisions*, for both modes
   - an unfinished quiz with a retired question, and one whose question has changed since
   - an answer comes back after the visitor has already gone on two questions
   - the results on the screen stay
6. End-to-end tests with two contexts:
   - start on A, go on with B: the same questions, choices in the same order, and the same place
   - then answer on A, which is behind: the notice, and the first answer counts
   - finish on B: A's start page no longer offers it after a reload, and the history has it once
   - finish on B while A shows a question: A's next answer leads to the results, with the notice
   - a new quiz on B replaces A's: A goes on with it after the next answer
   - both start a quiz while offline: the account has both, and offers one after the other
7. Update quiz-modes.md, "Both modes", and history.md: remove "Not built yet" where it's built.

## Out of scope
- Showing an answer of another device at once (plan/spec/scope.md)

## Done when
- `make check` and `make e2e` pass, and so do `make e2e browser=webkit` and `make e2e browser=firefox`.
- With an account on the live site, the owner starts an exam on the phone and finishes it on the laptop.
- The two tabs' tests from before still pass, without a change to what they expect.

## Outcome
Done in December 2026. What differs from the plan:
- **If a reply shows that another device was faster,** with an answer or a new quiz, the page loads the account again instead of working out the difference itself. So there is only one way in which a page follows (`followAccount`, `chooseQuiz`), for one more request in that case.
- **A load never takes away what the visitor has just done.** The plan compared only the start times of two quizzes.
- **A finished quiz is never given up after a 404,** because it belongs to the history. One that was finished elsewhere shows its results on an open page.
- **`DELETE` got `?if_unanswered=true`.** Starting a quiz asks nothing if the old one has no answer in this browser, although another device may have given some.
- **On an open quiz page, only a later quiz takes the place.** An older one is offered on the start page, from the next load on.
- **Signed in, the start page always keeps the place for two unfinished quizzes,** and not only on a device's first visit. "Loading your quizzes…" shows only on that first visit, after half a second.
- **Accepted:** `quiz.answer` is also recorded for an answer that another device was faster with, and `quiz.finish` isn't if the quiz ended there. With two tabs and another device, the notice can name the wrong one of them.
- **Planted mistakes:** the tests missed 11 of 102 at first. They notice all but one now, which changes nothing that a visitor could see.
- **The owner took an exam on their phone and laptop on 2026-12-31,** on the live site, and switched several times.
