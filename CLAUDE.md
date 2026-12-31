# Unofficial LangChain Certification Practice Quiz

A free practice quiz for the LangChain Academy exam, live at https://langchain-quiz.com. The browser loads the whole question bank once, and then runs every quiz by itself. The server delivers the bank, and saves the quizzes of signed-in visitors.

## Where things are

| Folder | What's there |
|---|---|
| `frontend/` | The quiz: React, TypeScript, plain CSS |
| `backend/` | The API, and the command that imports questions: FastAPI, Postgres |
| `content/` | The questions, as text files |
| `infra/` | The AWS setup, in Terraform |
| `.github/workflows/` | The checks, the deploy, the rollback, and the nightly copy of the database |
| `docs/runbooks/` | What to do when the live site breaks |
| `plan/spec/` | What the site does and why, one file per area. Its [README](plan/spec/README.md) says which |
| `plan/tasks/` | The open tasks. `make tasks` lists them |
| `plan/done/` | The archive of finished tasks |

- **Each of the first four has its own `CLAUDE.md`.** Read it before you change something there, if it hasn't loaded by itself.
- **For what the site should do,** read the one spec file about it. **For how it works,** read the code: its comments say why.
- **The archive is only for "why is this so?"** Search it (`grep -ril "scroll" plan/done`), and never read it to get started.

## Doing a task

- **From the plan,** by its key or as "the next task": follow [the `next-task` skill](.claude/skills/next-task/SKILL.md).
- **Anything else** needs no task file. Do it, check it, and hand it over in the same way.

## Commands

`make help` lists all of them. Run them here, in the root. For a single command in a folder, write `uv run --directory backend …` or `npm --prefix frontend …`. After a `cd` the shell would stay in that folder, and a command in parentheses always has to wait for the owner's OK.

- `make setup` prepares a new checkout.
- `make check` runs everything but the browser tests, in about 20 seconds. `make e2e` runs those: do it after a change to a page or to the API that it uses. Both need Postgres (`make db-up`).
- `make fmt` fixes the formatting.
- Start `make dev-backend` and `make dev-frontend` in the background, and stop them when you're done: ports 8000 and 5173 must be free again. The same goes for `make dev-workos` and port 4100.
- If Docker isn't running, ask the owner to start it.

## How the code is organized

- **By feature:** one folder for each user action, a *slice*, with the same file names in every slice. Slices never import each other. The app around them joins them.
- **Logic is in pure functions and classes** that a test can call. Pages, routes and commands stay thin.
- **`shared/` is small.** Code moves there for its third user, or if it's a core rule such as grading. Until then, repeat it.
- **A slice that gets too big** is split inside its own folder.
- **No layers, no containers, and no interface with a single implementation.**

## Rules

- **The owner stages every change,** to review it first. Don't run `git add`, `git commit -a` or `git commit <path>` unless they ask you to. List what you changed, and commit only what they have staged.
- **A push to `main` goes live at once.** Push only when you're asked to.
- **Never print, log or commit a key, or ask for one.** They are in the git-ignored `.env` files, and a command that needs one reads it from there. The repository is public, and so are its logs.
- **No personal data in traces:** no name, email or IP address, and no text that someone typed.
- **Don't write or change questions** unless that's the task.
- **Always use the Oxford comma,** in everything you write: "a, b, and c".
- **If your change makes a document wrong, correct it** in the same change: the spec, a `CLAUDE.md`, a comment.
