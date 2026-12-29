# The plan

| Folder | What it holds |
|---|---|
| `tasks/` | What is left to do, one file per task. `make tasks` lists them, and says which can start |
| `done/` | [The archive](done/README.md) of finished tasks |
| `spec/` | [What the site does and why](spec/README.md), kept up to date |

The owner starts a task with `/next-task`, or with `/next-task 5AJ` for a certain one. [That skill](../.claude/skills/next-task/SKILL.md) has the steps.

## A task's file

It's called `<KEY>-<slug>.md`. The key is the phase and a letter, never changes, and is never used again. These lines come first:

| Line | What it says |
|---|---|
| `# 5AJ: Title` | `[you]` at the end means that the owner has to do it, with an agent as the guide |
| `**Needs:**` | The tasks that must be finished before |
| `**Implements:**` | The spec files it's about |
| `**Who:**` | The agent, the owner, or both |
| `**Status:**` | `ready`: it has its steps. `outline`: only the goal is known, and whoever starts it plans it first. `on hold`: not now. `only when the owner asks` can follow |

[TEMPLATE.md](TEMPLATE.md) says how to write one.

## The phases

1. Foundations, 2. Question content, 3. Walking skeleton: finished
4. Go live and on call: the site is live. The alerts and the first drill are on hold
5. Quiz features
6. Accounts and history on the server
7. Reliability: on hold, like the alerts. 7H would come first, because it decides what they can be
8. Real questions. Only the owner starts these, when there are new notes from the course

## Keeping it small

Everything here costs an agent time before it can start. So `make check-docs`, which is part of `make check`, fails if a document grows beyond its limit, or if it names a file, a heading or a command that is gone. The limits are in `plan/plan.py`.
