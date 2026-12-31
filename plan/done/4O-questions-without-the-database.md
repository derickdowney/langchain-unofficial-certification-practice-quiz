# 4O: Give visitors the questions without the database

**Needs:** nothing
**Implements:** plan/spec/bank-loading.md
**Who:** agent; the owner looks at the result
**Status:** ready

## Goal
A visitor without an account doesn't need the database any more. So however many come, they can't use up its free month, and after a quiet spell the first one waits less. If the database stops, only the accounts stop with it. Do this before 8L, when more visitors come.

## Good to know
- **Every page load wakes the database,** because `GET /api/question-bank` asks it for the current version. Then it stays awake for 5 minutes. The free 400 hours a month last for 160 to 350 page loads a day, depending on how they're spread. `GET /api/me` doesn't use the database, for this reason.
- **After a quiet spell,** the first visitor waits for the database to wake up, which takes 0.7 to 1.2 seconds. If the server sleeps too, that takes 2.8 seconds more. Measured from the owner's Mac on 2026-12-31, after six quiet minutes: `/api/question-bank` 1.4 seconds, right after that 0.3, and `/api/me` 0.2.
- **Its free transfer of 5 GB a month** has the same cause. Measured with a proxy that counts bytes: a new browser takes 252 KB for all questions, so 5 GB are enough for 20,000 of them. Asking for the version takes 0.1 KB, and 100 older questions (`GET /api/question-revisions`) 95 KB.
- **Accounts take little of it:** a practice quiz of 50 questions 0.2 MB, an exam of 239 questions 3.4 MB, and the list at each page load 135 KB for 40 quizzes. But it's 14 MB for a full account.
- **Once either is used up, the database stops,** without a warning, until the next month or an upgrade ([architecture.md](../spec/architecture.md#hosting)). Then a new visitor gets no questions.
- **Each question in the file has the ID of its revision,** which only the production database knows. So the file can't be made before the import.
- **Today a deploy imports last,** so that new questions never arrive before the code that they need. A push that changes only `content/` releases nothing, because the app reads the questions from the database. Then the job checks that the site serves the version that it has just imported.
- **The deploy job takes 80 to 100 seconds,** about 40 of them for the image and 20 for the release. With only new questions, it takes 25.
- **An image's tag is its commit, and can't be replaced.** A second run for the same commit reuses the image.
- **Only the import and `get_question_bank` read `retired_at`,** so nothing else notices when the import comes earlier.
- **Tried on 2026-12-31** in a throwaway copy: with a dead database, a visitor loads the page and takes a whole quiz.

## Decisions
- **The questions are a file in the image.** A deploy makes it from the database, right after the import. The server's memory alone isn't enough, because it would still have to ask for the version. A file in S3 needs new parts at AWS. Neon's pay-as-you-go plan costs up to $20 a month, and the first visitor would still wait.
- **The file is exactly what the API answers,** so nothing changes for the browser. A new command prints it.
- **The server reads it when it starts, and doesn't start if it can't.** So the health check keeps a broken file from going live.
- **Without the setting `BANK_FILE`, it reads the database as before:** in development, so that new questions show after `make import-questions`, and in the tests.
- **The import comes before the release.** New questions can't arrive too early that way either, because the live version has a file of its own.
- **New questions release a new version,** which takes about a minute longer than today. A rollback takes the questions back too, so code and questions always fit together.
- **Older questions stay in the server's memory** once they're loaded, because they never change. Otherwise a script could still use up the transfer without an account.

## Steps
1. **The command** `get-question-bank`: `backend/features/get_question_bank/cli.py`, registered in `hosts/cli.py`.
2. **The server:** `bank_file` in `bootstrap/settings.py` and `shared/deps.py`, and `make_router` in the same slice reads it.
3. **Older questions:** a `handler.py` in `get_question_revisions` that asks the database only for those it doesn't have yet.
4. **The image:** a last stage `release` in the `Dockerfile` adds the file and the setting. `.dockerignore` lets the file in, `.gitignore` keeps it out of git, and `make image` builds the stage before it.
5. **The deploy** (`ci.yml`), in this order: build the image without pushing it, if the app changed, so that a failed build still changes nothing. Migrate. Import, and compare the version with the one that the site serves. If the app or the questions changed: write the file, build and push, release. Then check the site as today. If the site doesn't say its version, that counts as changed, or a deploy couldn't repair a broken site.
6. **Documents:** bank-loading.md, question-bank.md, architecture.md, and `docs/runbooks/roll-back.md`, where the version before may differ only in its questions.

## Out of scope
- What the accounts take. In real use, their hours run out long before their transfer.
- Somebody who signs in to do harm, or keeps the database awake with `/api/health`. Then the pay-as-you-go plan is the way out.

## Done when
- `make check` and `make e2e` pass.
- The release image, built on this computer with the local questions and started with a database address that leads nowhere, lets a visitor take a practice quiz.
- After the push, the deploy's log says which version the site serves. After six quiet minutes, `/api/question-bank` answers as fast as `/api/me`.

## Outcome
- **As planned.** The image that a deploy releases was started here with a database address that leads nowhere: all 239 questions came in 6 ms, and a visitor took a whole quiz. Only `/api/health` said that the database was gone.
- **There is still one path through the code:** `GetQuestionBank` gets its version and its questions from the file or from the database. So `ETag`, `304` and the attributes in the traces are the same.
- **The end-to-end tests use a file too,** made by the same commands as in a deploy.
- **If the setting were ignored, nobody would notice:** the site would go on with the same questions from the database. So `bootstrap/test_web.py` starts the whole app in a process of its own.
- **The deploy checks the versions twice:** the file must have the version that was just imported, and at the end the site must serve it. Its scripts were run here, with stand-ins for AWS and the site. The rest shows only on GitHub: this push tries the path for new code, and the next change to a question the one for new questions.
- **Found on the way:** a run by hand with `release` ticked reuses the image if its commit was released before. So a new build setting needs a new commit. architecture.md says so now.
- **After going back to an earlier point of the database,** its IDs no longer fit those in the image and in the browsers. 6P says what to do then.
