---
name: next-task
description: Do one task from the plan, the one whose key is given (e.g. 5AJ) or the next one that can start.
argument-hint: "[task key, e.g. 5AJ]"
disable-model-invocation: true
---

The key from the owner: "$ARGUMENTS". If it's empty, take the next task that can start.

1. **Get the task:** `uv run --directory backend python ../plan/plan.py task <KEY>`, or `make task` for the next one. It prints the task, or says why nobody can start on it. In that case, tell the owner and stop. (`make task key=<KEY>` does the same, but has to wait for the owner's OK.)
2. **Look at `git status`.** Leave changes in `content/questions/` alone, because those are the owner's notes. If anything else has changed, ask what it is before you touch it.
3. **If its status is "outline", plan it first.** Fill in the file as [plan/TEMPLATE.md](../../../plan/TEMPLATE.md) says, show the owner the plan with your open questions, and wait for their OK. Then go on in this session.
4. **Do the steps.** The task says what it needs, and the `CLAUDE.md` of each folder has the rules there. If a name in the task differs from the code, the code is right. What is under *Out of scope* stays out.
   - A task marked [you] needs the owner's accounts or decisions. Guide them one step at a time, and check what you can yourself.
   - Stop and ask only if the task contradicts the code or the spec, or if a decision is the owner's. Otherwise choose what fits best, and say so at the end.
5. **Check it:** everything under *Done when*, `make check`, and `make e2e` if a page or its API has changed. If only the owner can check something, ask them to.
6. **Leave what you learned where the next agent looks:**
   - a rule or a trap: in the folder's `CLAUDE.md`, or in a comment at the code
   - what the site does now: in `plan/spec/`
   - what another open task needs to know: under *Good to know* in its file
7. **Close the task.** Add `## Outcome` at the end of its file: the decisions, and what differs from the plan, in ten lines at most. Then move it: `mv plan/tasks/<file> plan/done/`.
8. **Hand it over.** Say what changed, what to look at, and what surprised you. List the files, with both places of the moved one. Then wait until the owner has staged them.
9. **Commit what is staged,** after comparing `git diff --cached --name-status` with your list. The message is the task's first line without `# ` and `[you]`. Don't push unless you're asked to. Then stop: one task per session.

If you find work that no task covers, add a file for it with the status "outline" and the next free letter of its phase (after Z comes AA). Tell the owner, but don't do it.
