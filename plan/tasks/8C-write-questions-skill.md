# 8C: The `/write-questions` skill

**Needs:** 8A, 2F
**Implements:** plan/spec/question-bank.md
**Who:** agent; the owner agrees on the tags and reviews the questions
**Status:** ready, only when the owner asks

## Goal
One command turns the owner's drafts for a topic into finished questions. Write the rules for hard and accurate questions, the list of tags, and a skill that the owner starts with, for example, `/write-questions MCP`. Then use it on one topic. Every other topic follows the same path (8D), so quality matters more than speed here.

## Good to know
- **This was written for MCP, which is finished by now.** So are the rest of "Building the Agent" and the first three topics of "Running the Agent": 284 questions, and no drafts (`make check-content`, December 2026). So the task waits until the owner has new notes. Ask which topic to start with.
- `content/README.md` describes the format, and `content/SECTIONS.md` (8A) the exam sections. The owner's wishes are under `# NOTES` in `content/questions/langchain-academy.md`.
- `.claude/skills/next-task/SKILL.md` is an example of a skill.
- **Only two slips change other questions without an error:** a changed `id:`, and a heading that is changed, deleted or pasted in. The import shows them as `retired` or `revised`, so look at those two numbers.
- The explanation, and a title for each source, are part of finishing a question. Without them the import stops.

## Decisions
- **A question is written once.** The skill only takes drafts, so running it again on a topic costs only what is new. `/write-questions <id>` writes one finished question again, and keeps its `id`.
- **At most 15 drafts per run,** because the owner reviews every one. Running it again goes on with the rest.
- **The notes are committed first.** Finished questions replace them, and the originals then stay in git.
- **The docs win, but not silently.** If the docs contradict a draft, or say nothing about it, it stays a draft and the owner hears why.
- **The tags are agreed on once,** for all topics in the notes. Later runs rarely add one, and never go back over finished questions.

## Steps
1. Replace the last section of `content/README.md` with these rules, and take what it already says from there:
   - **Keep the meaning.** Make the question and its right answer clear and exact, but ask about the same fact as the draft. Follow the owner's wishes under `# NOTES`. An `F:` line becomes a question about that fact.
   - **Short answers.** Cut a long right answer down to the fact that is asked.
   - **Lists** make good "select all that apply" questions, with one `A:` for each part. Aim for roughly 60% single choice, 25% multiple select and 15% true/false in the whole bank.
   - **Believable wrong answers:** take them from related concepts. Examples: skill metadata vs. skill instructions, `.env` vs. `instructions.md`, `include_tools` vs. `interrupt_on`. Make them the same length and style as the right answer, because a longer, more careful one gives the answer away. Keep the owner's own `W:` lines if they fit.
   - **Exact details matter:** file names, argument names and default values, such as the 85% summarization threshold.
   - **Varied forms:** some scenarios ("Your agent does X. Why?") and some "Which of these is **NOT** true?" questions, with the NOT in bold.
   - **Multiple select gives no partial credit,** so each answer must be clearly right or clearly wrong on its own.
   - **No "all of the above" or "none of the above":** the app shuffles the answers, which breaks them.
   - **True/false:** don't let absolute words like "always" or "never" give the answer away.
   - **Code** goes in a code block with a language.
   - **Explanation:** follow "Explanations" in the same file. Without its `E:` line, a finished question stops the import.
   - **`id`:** name the fact being tested (`mcp-tool-name-prefix`). Never use one again, even after deleting its question.
   - **`section`:** follow `content/SECTIONS.md`.
   - **Never from the real exam:** don't copy a question from the certification exam, or write one from anyone's memory of it. The site promises visitors this (plan/spec/disclaimer.md).
   - **Accuracy:** check that the right answers are right, and that the wrong ones are wrong, in the official LangChain docs or course material, not just the notes. Put each page in a `source` line, with the title that it has in the other questions, or by the same pattern if it's new.
2. Check whether the tags in `content/tags.txt` fit the new notes too. Keep the list short: each tag should fit questions in more than one topic. The owner agrees on every change before you go on.
3. Write `.claude/skills/write-questions/SKILL.md`, with a topic or an `id` as its argument and `disable-model-invocation: true`, so only the owner can start it. It says to:
   1. Stop if `git status` shows changes in `content/`, and ask the owner to stage them for a commit first.
   2. Run `make import-questions`, so that the database matches the files.
   3. Find the topic with `grep -n '^#'`, and read only that part of the file, plus `# NOTES`, `content/README.md` and `content/SECTIONS.md`.
   4. Finish each draft in place by following the rules. Every page of the docs has a text version, `https://docs.langchain.com/<path>.md`, and https://docs.langchain.com/llms.txt lists them.
   5. Change nothing else in the file: not a question with an `id`, not another topic.
   6. Run `make check-content`, then `make import-questions` again. It must report only added questions: 0 revised, retagged and retired. That proves no finished question changed.
   7. Report what it finished, which drafts are left and why, and every place where the notes and the docs disagree. Then hand over for review and commit, as in the `next-task` skill, with a message such as `Questions: MCP`.
4. In `content/CLAUDE.md`, allow the skill to edit the notes, next to phase 8 tasks.
5. Follow the skill for the topic that the owner chose.

## Out of scope
- Other topics (8D)

## Done when
- `make check` passes, and `make import-questions` has reported only added questions.
- Every draft of that topic is finished, or on the list for the owner with the reason.
- Every finished question has an explanation and at least one official source.
- With one new draft in that topic, running the skill again finishes that one and leaves every other line of the file as it was (`git diff` shows it). Remove the test question before the hand-over.
- The owner has agreed on the tags, and has reviewed the questions and the list of disagreements.
