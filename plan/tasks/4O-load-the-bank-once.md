# 4O: Load the question bank from the database only once

**Needs:** nothing
**Implements:** plan/spec/architecture.md
**Who:** agent, once the owner has decided
**Status:** outline

## Goal
The database's free transfer lasts, however often the question bank is asked for. Do this before 8L, when more visitors come.

## Good to know
- **Neon's Free plan allows 5 GB of transfer a month** out of the database. After that, the database is suspended until the next month or until the plan is upgraded (its documentation, December 2026). Then new visitors get no questions, and nobody can save anything. Whoever has the bank in their browser can still take quizzes.
- **Each browser that doesn't have the current bank costs about 0.2 MB of it,** because the server loads all questions from the database every time (`backend/features/get_question_bank/`). That's enough for 25,000 times a month. A browser that has it costs next to nothing: the server only looks up the version.
- **`GET /api/question-revisions` reads from the database too:** up to 100 older questions at once, for the results of older quizzes. They never change.
- **An account's list of quizzes** (`GET /api/attempts`) comes from the database at each page load too. For 100 quizzes of 50 questions it's about 0.6 MB, and for a full account 13 MB.
- **Where to see it:** the Neon console, the project's *Overview* page, under *Usage*.
- **The pay-as-you-go plan** has no monthly minimum, 500 GB of transfer, and a spending limit that one can set. Neon sends an email at 80% and at 100% of that.

## To decide
- **Is it enough if each server keeps the questions in its memory,** also the older ones, and asks the database only for the version? A suggestion: yes, first. It costs nothing and is little code.
- **Should there be something for the accounts' lists too?** For example, the server could answer that nothing has changed since the browser's copy, as it does for the bank.
