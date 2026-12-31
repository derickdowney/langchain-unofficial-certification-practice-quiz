# How to plan a task

Plan a task right before it's done, so that it fits the code as it is then. Read its file, the spec files after *Implements*, and the code that it builds on. Then complete the file. If several tasks share one design, as in phase 6, they can be planned together: the design goes in the spec. Whoever starts one of them still checks its names against the code first.

- **It stands alone.** Whoever does the task reads this file, the `CLAUDE.md` of each folder and the code. So write down the facts it needs, and never "see task 3C". If you had to search the archive for something, put the answer in the file.
- **Real names.** Look up every file, function, table, option and version that you write down. Memory is often out of date.
- **One commit** that the owner can review in one go. If it gets bigger, split it, and give the second part a file of its own.
- **Safe to push.** Every push to `main` goes live. If the task needs a setting or a database change, say in which order they arrive (`backend/CLAUDE.md`).
- **Nothing that waits for a keyboard,** because an agent's shell can't answer. Servers run in the background, and stop at the end.
- **Every check has a result:** a command and what it shows, or something to look at. Say so if only the owner can do it.
- **The owner decides** what visitors see, what costs money, and what can't be undone. Put such questions to them, each with your suggestion. Decide the rest yourself, and write it down under *Decisions*.
- **Short:** at most 2,500 tokens, which is about 120 lines.

```markdown
# <KEY>: <Title>

**Needs:** <keys, or "nothing">
**Implements:** plan/spec/<file>.md
**Who:** agent | agent; the owner looks at the result | the owner, guided by an agent
**Status:** ready

## Goal
What is true once it's done, and why that matters. Two to four sentences.

## Good to know
- <a fact, a name or a trap that isn't obvious from the code>

## Decisions
- **<What>,** because <why>.

## Steps
1. ...

## Out of scope
- <work> (<the task that does it>)

## Done when
- `make check` and `make e2e` pass.
- <command> shows <result>.
```
