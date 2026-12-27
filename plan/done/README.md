# Finished tasks

The archive. It's here to answer "why is this so?", and not to get started with: what still matters is in the `CLAUDE.md` files, in the [spec](../spec/README.md) and in the comments of the code. If those say something else, they are right.

- **Find a task by a word:** `grep -ril "scroll" plan/done`
- **List all of them:** `grep -h '^# ' plan/done/*.md`
- **Find the task behind a commit,** which has the same name: `git log --oneline | grep 5AF`

Each file has its goal, its decisions and its steps, and at the end what came out of it, with measurements ("Completion notes", or "Outcome" in the newer ones).

They are as they were when the task was finished, and nobody updates them:
- **`plan/tasks/<file>`** is now in this folder.
- **`plan/CONVENTIONS.md`** is now the `CLAUDE.md` files. The steps for doing a task are now the `next-task` skill.
- **"The index"** was a list of all tasks in `plan/README.md`. Now `make tasks` lists the open ones.
- **`global.css`** held every style. Now each slice has a `styles.css`, and the colors are in `src/app/base.css`.
- **Keys on every page (5M, 5U, 5X, 5G, 5AC)** are gone since 5AN: only taking a quiz has them.
- **YAML questions (2A)** became plain text in 2F, and exams by section (5D, 5E) became exams by topic in 5AK.
