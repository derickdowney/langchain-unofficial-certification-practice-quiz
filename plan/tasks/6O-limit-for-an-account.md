# 6O: Keep one account from filling the database

**Needs:** 6E
**Implements:** plan/spec/history.md
**Who:** agent, once the owner has decided
**Status:** outline

## Goal
Nobody can stop all the others from saving their quizzes.

## Good to know
- **The database has room for 1 GB** on Neon's Free plan. Once it's full, everything can still be read, but nobody can save an answer any more, and no new questions can be published. Deleting rows isn't enough to get out of that: it also takes `VACUUM FULL`, or a paid plan (Neon's documentation, December 2026).
- **A real quiz takes little:** 7 KB for 50 questions. But the server accepts up to 2,000 questions in a quiz (`backend/shared/attempts.py`), and any number of quizzes. So a script with one account could fill everything within minutes. `infra/api.tf` lets through 20 requests a second.
- **Such an account's list still works:** `GET /api/attempts` with 100,000 answers is about 13 MB, compressed 1 MB, and takes a second on the owner's Mac (6F). Lambda is slower. Its limit of 6 MB counts what is left after compression.
- **Sign-in is open to everybody since 6L.** The owner wanted it live before this task and 6P, so this one is next.
- **Visitors without an account wouldn't notice a full database:** their quiz only reads the questions.
- **The page gives up a quiz that the server refuses** with a 4xx (6G). A full account needs a better answer than that.
- **While the browser's quizzes move into an account** (6I), a refused one stays in the browser, and the next one is still tried. So with a full account, each of them would send its request and record a `quiz.refused`, and the page would say "Moving them didn't work. Please try again." `moveQuizzes.ts` should stop at the first one then, and the page should say why.

## Decisions
The owner agreed to both on 2026-12-31:

- **An account holds up to 100,000 answers.** That's 2,000 quizzes of 50 questions, and little more than 1% of the database.
- **A full one says:** "Your account is full. Clear your history to save more quizzes."

## To decide
- **How many questions may a quiz have?** A suggestion: 1,000 instead of 2,000. In December 2026, the bank has 239.
