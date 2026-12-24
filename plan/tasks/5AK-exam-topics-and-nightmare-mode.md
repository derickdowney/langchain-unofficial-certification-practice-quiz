# 5AK: Choose the topics of an exam, or all of them with Nightmare Mode

**Needs:** 5D, 5E, 5G, 5AG
**Implements:** plan/spec/quiz-modes.md (Exam Mode), plan/spec/history.md, plan/spec/question-bank.md, plan/spec/observability.md
**Who:** agent; the owner looks at the result

## Goal
In Exam Mode, visitors choose topics just as in Practice Mode, and get all of their questions shuffled together. "Nightmare Mode" below the topics ticks every one of them: hundreds of questions, and no word about right or wrong until the end. The owner asked for this on 2026-12-23, so that Exam Mode becomes "something you slowly work through", and doesn't force everyone through every question at once. 5AL then makes a level of each topic, with gold stars.

## Read first
- Completion notes of 5D, 5E, 5G and 5AG
- `frontend/src/features/configure_quiz/`, `frontend/src/features/take_quiz/` (`logic.ts`, `QuestionCard.tsx`), `frontend/src/shared/quiz_settings.ts`, and `describeAttempt` (in `view_history/logic.ts`, or where 5AI has moved it)

## The owner's decisions
- **The topics look and work as in Practice Mode.** A visitor can tick several, and their questions are shuffled together.
- **"Nightmare Mode" is always at the bottom of Exam Mode, and selects everything.** At first it was to appear only after all gold stars.
- **An exam starts only with at least one checkbox ticked.** Until then, "Start quiz" is disabled, Enter does nothing, and "Choose a topic" is next to the button. In Practice Mode, nothing ticked means everything, but here that is Nightmare Mode.
- **The order by exam section ends,** because all questions are shuffled together. So the line "Section: Build" above each question goes. The table "Score per Section" stays until 5AL replaces it with one per topic. The questions keep their `section:` line, which no page shows after that.

## Other decisions
The owner can change any of these.

- **"Nightmare Mode" is no state of its own.** It's ticked exactly when every topic is, however that came about. Ticking it ticks all topics, and unticking it unticks all.
- **An exam saves its choice like a practice quiz:** `settings` is `{ ...DEFAULT_SETTINGS, topics }`. After Nightmare Mode, `topics` is empty, which already means "every topic". So an old Nightmare Mode still is one after the course has grown. Only exams from before this task have `settings: null`. Nothing stored must change, and an unfinished exam from before goes on as it was.
- **There are no other options,** such as a limit or tags: 5AL scores whole topics.
- **The topics are always open,** in a plain group "Exam topics" and not in a panel, because they are what Exam Mode is about.
- **Each mode keeps its own ticks** while the other one is chosen. Which topics are closed is the same in both, so one state is enough.
- **Keys:** "Nightmare Mode" has the number after the modes, where Practice Mode has "Practice options". So "Your history" has the same number in Exam Mode as with the options closed. The topics have none, as in Practice Mode. If nothing has the focus when Exam Mode is chosen, the group of topics gets it, so that Tab goes to the first one (5AG does this for the options).
- **In Exam Mode, only Enter starts the quiz.** With the topics, the page is often longer than the window, and Space scrolls it.
- **Names:** the history says "Exam: MCP, Tools", "Nightmare Mode", or just "Exam" for one from before. The start page goes on calling an unfinished one "exam" (`QUIZ_NAMES`): its number of questions says enough.
- **There's still one unfinished exam at a time.** Whoever starts another one loses an unfinished Nightmare Mode, but is asked first, as now.

## Steps
1. In `configure_quiz/logic.ts`, `examQuestions(bank, topics, random)` gives the questions of the chosen topics (`matchingQuestions`), all shuffled together, and with shuffled choices. No topic means every question.
2. In `ConfigureQuizPage.tsx`, show `TopicPicker` in Exam Mode, with ticks of its own, and below it the checkbox "**Nightmare Mode**: every question (194)", behind a thin line. The number next to "Start quiz" counts the ticked topics' questions. With nothing ticked, the list of topics is empty, and `matchingQuestions` takes that as every topic. So check for it first, or an exam of all 194 could start.
3. In `QuestionCard.tsx`, remove the section's line, and its style from `global.css`.
4. In `describeAttempt`, add the names above. In the list of the history, an exam's row says "Exam: MCP": without "Exam", it would look like a practice quiz.
5. Correct the comments that say that an exam has no choices or settings, in `quiz_settings.ts`, `attempt.ts`, and both `logic.ts` files with a `QuizRequest`. `quizAttributes` needs no other change: `app.quiz.order` becomes `shuffled`, and `app.quiz.topics` the chosen ones.
6. Unit tests:
   - `examQuestions`: only the chosen topics, every question once, not in the order of the sections or topics, choices shuffled except true/false.
   - The start page: several topics, Nightmare Mode ticked in each possible way and unticked by one topic, the keys, and both modes keeping their ticks. With nothing ticked, neither a click nor Enter starts anything.
   - The request that starts, the names in the history (with an exam from before), and the span.
7. End-to-end tests: `exam.spec.ts` takes Nightmare Mode, and no longer checks the order. Add a short exam of two topics that asks only their questions. In `quiz.spec.ts`, four tests start an exam, and three of them look for "Section: Build".
8. Update the specs:
   - quiz-modes.md: the table, "Exam Mode", and the list of keys
   - question-bank.md, glossary.md ("Exam Mode", "Exam section" and a new "Nightmare Mode"), and the goal in `plan/spec/README.md` and `plan/README.md`: Exam Mode no longer has the exam's four sections
   - history.md (`settings`) and observability.md (`app.quiz.order` and `app.quiz.topics` in an exam)
   - `plan/tasks/8A-exam-sections.md`, which says that Exam Mode groups questions by section

## Out of scope
- Gold stars, passes, and the score per topic (5AL)
- The minigame (5AM)
- Removing `section:` from the questions. Phase 8 still uses it (8A, 8K).
- An unfinished Nightmare Mode next to another unfinished exam

## Done when
- `make check` and `make e2e` pass.
- With the real questions: an exam of MCP and Context Hub asks 17 questions, mixed. Nightmare Mode asks all 194. With nothing ticked, no exam starts.
- An exam that was started before this change can be finished, and exams from before are in the history as "Exam".
- With the keyboard alone, from the start page: the number of Exam Mode, the one of Nightmare Mode, and Enter start it. Tab and Space tick a single topic.
- In Practice Mode, the start page looks the same as before, and so does its first window on a phone.
- In windows of 320, 390 and 720 px and in both themes, "Nightmare Mode" can be scrolled out from behind the row with "Start quiz".
- The owner has seen it.

## Completion notes
_Not started._
