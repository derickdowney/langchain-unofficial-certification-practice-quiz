# 6I: Move the browser's quizzes into an account

**Needs:** 6M
**Implements:** plan/spec/history.md, plan/spec/design.md
**Who:** agent; the owner looks at the result
**Status:** ready

## Goal
Somebody who has taken quizzes without an account doesn't lose them by signing in, nor the gold stars that they have won: the app offers once to move all of it into the account.

## Good to know
- **The browser's own quizzes** are in the database `langchain-quiz` (owner `null`, 6N): finished ones in `attempts`, and at most one unfinished for each mode in `quizzes`.
- **An open tab can bring a moved quiz back.** Its page keeps the owner that it was opened with (6N), and each step writes the whole quiz again, even if it's gone from the database. Nothing is lost: moving it a second time fills only what is still empty in the account.
- **`POST /api/attempts` takes a whole quiz,** finished or not, grades it again, and changes nothing if it comes twice (6E). An `Attempt` can go there as it is. For an unfinished one, `toAccountQuiz` in `take_quiz/logic.ts` makes the JSON.
- **Send them with `inTurn`** (`shared/account/send.ts`) and `apiSend` with the account's ID (6G). Afterwards, `loadAgain` (`shared/attempts/useAttempts.ts`) loads the account again, and also takes over the unfinished quizzes (6M). A quiz without a note in `unsent` that the account doesn't have counts as deleted elsewhere, and goes: so save nothing in the account's database before the account has it.
- **Attempts from every earlier version of the app must work:** see history.md, "The attempt format". 6E accepts them all.
- **The gold stars, the progress, the missed questions and the minigame** follow from the finished quizzes, and nothing of them is stored (`shared/ranks.ts`, history.md). So they come along. Tried on 2026-12-30: with the stores `attempts` and `revisions` copied into the account's database, the account had the same three stars.
- **Other people may have used this browser.** So the app asks, and never moves anything by itself.
- **Signing in always ends on the start page,** where Enter starts a quiz. In a dialog there, the harmless choice comes first and has the focus (design.md), as in `ContinueQuiz.tsx`. Here it's "Yes": after a "No" by mistake, the account has none of the visitor's stars.
- **"Your history" is on the start page only with a finished quiz** (`ConfigureQuizPage.tsx`), and a new account has none. So after a "no", nothing would lead to the line on the history page.

## Decisions
The owner agreed to the first four on 2026-12-29. On 2026-12-30 they asked that nobody loses gold stars by making an account. Since then, the question names the stars, and "Yes" comes first.

- **A dialog on the start page asks once for each account in this browser:** "Move the quizzes in this browser into your account?" Below it: "There are 12 finished quizzes with 3 gold stars, and an unfinished exam." The choices are "Yes, move them", which comes first and has the focus, and "No, leave them here".
- **After a "no", a line on the history page stays as long as there's something to move:** "12 quizzes are only in this browser." with a button "Move them into your account". For as long, "Your history" is on the start page, even if the account has no quiz yet.
- **Each quiz leaves the browser as soon as the account has it,** one after the other, the oldest first. So closing the tab in the middle loses nothing, and the rest can be moved later.
- **The unfinished ones move too.** If the account has one in the same mode, it keeps both, and the start page offers the later one first (6M). Nobody has to choose.
- **What the server refuses stays in the browser,** and the page says how many. If the server doesn't answer, it stops and says so.
- **The minigame's best score doesn't move,** and neither does the theme.
- **The slice is `import_local_history`,** in the frontend only.

## Steps
1. A pure function for what there is to move, in words: one and several, with and without unfinished ones and gold stars.
2. Moving, on a fake `fetch`: everything works, one is refused, the connection breaks after the third, and the same quizzes a second time.
3. The dialog, and the line on the history page. When all are moved, load the account again (6G), so that the pages show them.
4. When no finished quiz is left in the browser, empty its store `revisions` too.
5. Unit tests with an attempt from each earlier format: before 5G, 5I, 5K and 5AK. The stars, the progress and the missed questions are the same before and after.
6. End-to-end tests:
   - a visitor with a gold star, another finished quiz and an unfinished one signs in and presses Enter: the star is still there, both quizzes are in the history, the start page offers the unfinished one, and a second device has all of it
   - "No", then from the start page to the line on the history page
   - after signing out, the browser's own history is empty
7. Update history.md and design.md.

## Out of scope
- Moving quizzes out of an account

## Done when
- `make check` and `make e2e` pass, and so do `make e2e browser=webkit` and `make e2e browser=firefox`.
- The owner's own history, from their everyday browser, moves completely into their account on the live site. Before that, count its quizzes on the history page and its gold stars, and compare.
- The owner has seen the dialog and the line, on a phone too.

## Outcome
Done in December 2026. What differs from the plan, or wasn't in it:
- **Only a "No" is remembered,** in `localStorage["local-history-stays"]`, as the account's ID. It's the only thing of an account that stays after signing out. After a "Yes", the app asks again if somebody takes new quizzes without signing in.
- **"No" and Escape also stop a move that is running.** What has moved stays in the account.
- **A finished quiz is copied into the browser's copy of the account as soon as the account has it.** So its stars are there even if the account can't be loaded again right after.
- **While they move, the sentence stays the same, and only the button counts down.** Otherwise a star would seem to get lost.
- **There's one message for a refusal and for a server that doesn't answer:** "Moving them didn't work. Please try again." The sentence above it says what is left.
- **A move goes on when the visitor opens another page of the site,** and no page starts a second one.
- **Tried with seven quizzes in all old formats, on the real server:** the stars, the marks, the progress and the missed questions were the same before and after.
- **Planted mistakes:** the tests missed 3 of 69 at first, and notice all of them now.
- **The owner moved their own quizzes on 2026-12-31,** from Chrome on their phone, where they saw the dialog. After signing in on the laptop, both gold stars were there.
