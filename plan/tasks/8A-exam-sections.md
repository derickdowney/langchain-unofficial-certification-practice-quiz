# 8A: Describe the four exam sections

**Needs:** nothing
**Implements:** plan/spec/question-bank.md (exam section), plan/spec/quiz-modes.md (Exam Mode)
**Who:** agent; the owner confirms the result
**Status:** ready, only when the owner asks

## Goal
This is the first task for the next real questions, done once the owner has finished the course. Every question belongs to one of the four sections of the real certification exam: Build, Test, Deploy or Monitor. The app doesn't show them, because its exams are about topics. Phase 8 uses them to see which parts of the real exam have too few questions (8K). Authors need a short, reliable description of what belongs in each section, so that they all choose sections the same way. Write it in `content/SECTIONS.md`.

## Good to know
- The headings of `content/questions/langchain-academy.md` show which subjects the notes cover so far.
- `make check-content` counts the finished questions in each section. In December 2026: Build 180, Test 6, Deploy 53, Monitor 0.
- `content/README.md` describes the `section` line of a question.

## Steps
1. Search for LangChain's official description of the LangChain Academy certification exam and its sections, such as the certification page on the LangChain Academy site, an exam guide or an FAQ. Use only official LangChain sources.
2. Write `content/SECTIONS.md`:
   - **One part per section** (Build, Test, Deploy, Monitor), each with:
     - its scope in a short paragraph
     - typical subjects as bullets
     - examples from the current notes, e.g. configuring MCP servers in `tools/mcp.py`, or `mda deploy`
   - **Borderline cases**, each with the rule for choosing a section. For example: is `mda dev` with LangSmith Studio Build or Test?
   - **Weights:** each section's share of the exam, if the official source gives it. A shorter, exam-length quiz could use them later.
   - **Coverage:** which sections the notes cover so far. It matters, because the bank has few questions about testing and none about monitoring until notes for those exist.
   - **Sources:** links, and the date you checked them.
3. If you can't find an official description, write the best draft you can from the course material. Start the file with "Draft: needs the owner's confirmation", and ask the owner to confirm before you finish the task.

## Out of scope
- Choosing questions' sections (8C and 8D)
- Code changes

## Done when
- `content/SECTIONS.md` describes all four sections and gives sources and the date.
- The owner has read it. If it's a draft, the owner has confirmed it or corrected it.
