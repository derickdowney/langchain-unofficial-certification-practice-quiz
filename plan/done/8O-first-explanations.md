# 8O: The first explanations, and a title for every source

**Needs:** 5AH
**Implements:** plan/spec/question-bank.md
**Who:** agent; the owner reads the explanations and says what to change

## Goal
The 17 questions of the first topic, Managed Agents Overview, explain their right answer, and all 194 questions link to their sources by title. The owner tries this together with 5AH. What they say about tone and length then holds for the other 177 explanations, so this topic comes first and alone.

## Read first
- Completion notes of 5AH
- `content/README.md`, and the first topic in `content/questions/langchain-academy.md`

## Decisions
- **The rules for an explanation,** which go into `content/README.md`:
  - Write for someone who has never used LangChain. Explain each term in passing, because this may be the only question they read.
  - Say why the right answer is right, and then what the wrong answers that people fall for really are. Not every wrong answer needs a sentence.
  - 1 to 3 short sentences, and at most 40 words. The owner found five samples of 46 to 59 words right in tone, but too long.
  - Name an answer by what it says, never as "the second one", because the app shuffles them.
  - Say only what the sources say, in your own words. Check each claim on the page. If none of the question's sources says it, add the page that does.
- **The rules for a source:** the title is the product and what the page is about, e.g. "Managed Agents: tools". A page has the same title in every question. The most useful page comes first.
- **Nothing else in the file changes.** If the docs contradict a finished question, tell the owner instead of rewriting it.

## Steps
1. Add the rules to `content/README.md`.
2. Give each of the 63 pages a title, and change the 296 `source:` lines with a script. Then make the import refuse a source that isn't `[title](https://…)`.
3. Write the 17 explanations. Each page of the docs has a text version, `https://docs.langchain.com/<path>.md`.
4. Check them: every claim is on one of the question's sources, none is longer than 40 words, and none counts the answers.
5. Import them, and show the owner the demo.

## Out of scope
- The other 177 explanations (8P, 8Q)

## Done when
- `make check` passes.
- `git diff` on the question file shows only new `E:` lines, `source:` lines that have the same address as before, and new `source:` lines that an explanation needs.
- Each of the 63 pages still answers.
- The owner has read the 17 explanations in the demo.

## Completion notes
- **The 17 texts have 34 words on average,** and 38 at most. Each claim was checked on the question's sources. Two needed one more page: what a framework and a runtime are (`agent-equals-model-plus-harness`), and when an agent is compiled (`wiring-in-means-passing-to-definition`). So there are 298 `source:` lines now.
- **The owner tried them on 2026-12-23: "these are great!"** So 8P and 8Q write in the same way.
- **The docs contradicted none of the 17 questions.**
- **An explanation goes right above the `id`.** The texts were added by a script, which also checked that the file without its additions is the old one.
- **The titles** are the product and the subject, e.g. "Agent Server: threads" or "LangChain: guardrails". Before giving a page a title, look whether another question already links to it.
- **The import checks the form of a source** (`LINK` in `import_questions/handler.py`), but not that a page has the same title everywhere.
- All 63 pages answered on 2026-12-23. The two on modelcontextprotocol.io lead on to the current version of that site.
