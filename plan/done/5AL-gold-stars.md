# 5AL: Gold stars and passes for each topic

**Needs:** 5AK
**Implements:** plan/spec/quiz-modes.md (Exam Mode, the results), plan/spec/history.md, plan/spec/design.md, plan/spec/scope.md
**Who:** agent; the owner looks at the result

## Goal
Every topic becomes a level to win. Its best exam gives it a gold star, a green or a yellow pass, or a red mark, on the start page next to the topic. The results of an exam show the same for each of its topics. The owner asked for this on 2026-12-23, so that visitors "slowly work through and win achievements" in Exam Mode. In task 5E they had decided against a passing score, so plan/spec/scope.md changes too. 5AM adds a minigame for those who have every star.

## Read first
- Completion notes of 5AK, 5E, 5AC and 5AF. This file was written before 5AK was done. Where a name here differs from its notes, use theirs.
- `frontend/src/features/configure_quiz/`, `frontend/src/features/review_results/` and `frontend/src/app/routes.tsx`

## The owner's decisions

| Score in the topic | It shows |
|---|---|
| 100% | a gold star |
| 90% to 99% | a green pass, `✓ 93%` |
| 80% to 89% | a yellow pass, `✓ 83%` |
| less than 80% | a failed attempt in red, `✗ 60%` |
| no exam yet | nothing |

- `percent` rounds down, so 89.99% is still yellow, and 100% always means that every answer was right.
- **An exam of several topics counts for each of them,** by its score in that topic alone.
- **The best exam counts,** so a worse one later takes nothing away. Practice quizzes don't count, because they show right and wrong as they go.
- **Nothing is locked, and nothing is chosen for the visitor.** They tick any topics, in any order, and no exam starts before that (5AK). The owner doesn't want a key that starts the next topic.

## Other decisions
The owner can change any of these.

- **Nothing new is stored.** The marks follow from `useAttempts()`, by the questions' IDs, so exams from before this task count too. "Clear history" takes the stars away, and has to say so: "It has 12 quizzes, your stars, and the questions you got wrong."
- **An exam counts for a topic only if it asked at least half of the questions that the topic has now.** Questions sometimes move to another topic. Without this, one right answer to a moved question would win its new topic a gold star.
- **So a star stays when the owner adds questions,** unless the topic more than doubles. A new topic starts without one.
- **Nightmare Mode has a mark too,** for its score as a whole. Only exams of every topic count for it, which includes those from before 5AK.
- **"★ 2 of 9" is at the right of "Exam topics".** It counts the topics with questions. Those above them have no mark.
- **After an exam, "Back to the start" leads to Exam Mode,** where the new mark is. Nothing is ticked there, and the group of topics has the focus, so that Tab goes to the first one (5AK). Any other visit still starts with Practice Mode.
- **In the results, a table "Score per Topic" replaces "Score per Section":** each topic with "9 of 11" and its mark, in course order. In "Review Results", an exam's topics have the same colors. After a practice quiz, nothing changes.
- **No text says what a star means for the real exam** (plan/spec/disclaimer.md).

### How the marks look
Three styles were drawn, and this one was the clearest: small rounded labels, and a star without a label. These colors were checked in both themes, and text has at least 6.7:1.

| Mark | Text or outline | Background |
|---|---|---|
| Green | `--right` | `--right-tint` |
| Yellow | `light-dark(#5c3a00, #ffd84d)` | `light-dark(#ffe48a, #4a3b08)` |
| Red | `--wrong` | `--wrong-tint` |
| Star | outline `light-dark(#9a6700, #ffd84d)` | filled with `light-dark(#ffc928, #ffd84d)` |

- The star is an SVG path on a grid of 24 by 24, because not every font has one: `M12 2.8l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4-5.8-3-5.8 3 1.1-6.4L2.6 9.6l6.5-.9z`. It needs its outline, because gold on white has almost no contrast.
- In the drawing, the star made its row a little higher than the others. It must not.
- The sign and the percentage are always there, for anyone who can't tell the colors apart. Screen readers get words: "gold star", "passed with 83%", "not passed, 60%".

## Steps
1. Create `src/shared/ranks.ts` with `rankOf(percent)` and `bestExams(bank, attempts)`, which gives the best percentage of each topic with questions, and of Nightmare Mode. It's in `shared/` because it's one rule for two slices, and 5AM needs it in the host. Use `percent` from `shared/grading.ts`. If 5AI isn't done yet, move it there as 5AI's first step says.
2. Create `src/shared/ui/RankMark.tsx`, the mark itself.
3. In `configure_quiz/`, give `TopicPicker` an optional mark for each topic, which only Exam Mode uses. Add the number of stars, and the mark of Nightmare Mode.
4. In `review_results/`, replace `scoreBySection` and its table, and pass on whether it was an exam to `ReviewResults`. `EXAM_SECTIONS` in `bank.ts` has no users after that: remove it, but keep the type.
5. Let the way back from an exam's results choose Exam Mode, with React Router's `state` on the link. `SetupRoute` reads it, and passes it on.
6. Change the text of `ClearHistory.tsx`.
7. Unit tests:
   - `rankOf` at 79, 80, 89, 90, 99 and 100
   - `bestExams`: the best of several, one exam for several topics, a practice quiz, an exam from before 5AK, half of the questions and one less, a new and a retired question, Nightmare Mode
   - the start page: the marks and the number of stars, with none, some and all of them
   - the results: the marks after an exam, none after a practice quiz, and the way back to Exam Mode, with nothing ticked
8. An end-to-end test: an exam with the first topic all wrong and another one all right. The results and the start page show a red mark and a star. The placeholder topics have two questions each, so yellow and green can't happen there.
9. Update the specs:
   - quiz-modes.md: the results, "Exam Mode", and the start page after an exam
   - scope.md: the line about a passing score. What stays out is a mark that says "ready for the exam".
   - design.md: yellow and gold have a second meaning now, next to the disclaimer's
   - history.md and glossary.md: "Gold star" and "Pass", how they're worked out, and that clearing the history takes them away

## Out of scope
- The minigame, and a word about it after the last star (5AM)
- Marks in Practice Mode, in the history's list and on "Your progress"
- Stars in the visitor's account: they follow from its history (6G). Until then they're in this browser only, and Safari deletes them after about a week without a visit, as it does with the history.

## Done when
- `make check` and `make e2e` pass.
- With the real questions, and made-up exams written to the store `attempts` by a throwaway script outside the repo, each topic shows the mark that the script expects.
- A topic with 6 questions goes from red to yellow (5 of 6) to gold. It can't be green, and that's fine.
- With the keyboard alone, a visitor gets from one exam's results to the next exam: `1` leads back to Exam Mode, Tab and Space tick a topic, and Enter starts it.
- In windows of 320, 390 and 720 px and in both themes, nothing scrolls sideways, and every row of the topics is as high as before.
- The owner has seen it.

## Completion notes
- **`bestExams` gives `{ topics: [{ path, best }], stars, nightmare }`,** with percentages, or `null` where there was no exam. Every topic has a gold star when `stars` is as large as `topics`.
- **`samePath` and `isWithin` are in `shared/question_bank/topics.ts` now,** because `ranks.ts` is their third user. Two slices each had a copy.
- **The link from the results brings its quiz's mode along,** after both modes. So after a practice quiz, the start page still begins with Practice Mode. To practice the wrong answers of an exam, a visitor now has to pick Practice Mode first.
- **The question before "Clear history" only mentions the stars if there was an exam.** Otherwise there are none to lose.
- **In the results, the star stands alone too,** without a "100%": "11 of 11" is right next to it. The marks in "Review Results" are the same ones as in the table.
- **Step 8 has no test of its own.** The two end-to-end tests of exams check the marks: one for a red mark and a star, and the way to the next exam with the keyboard alone, and one for Nightmare Mode, which is yellow there (80%).
- **Checked with the real questions in Chromium, Firefox and WebKit:** everything under *Done when*. The owner approved it on 2026-12-24. For 52 random histories, all 520 marks and 203 rows of results were what a script worked out by itself. The topic with 6 questions went from red (3 of 6) to yellow (5) to gold (6), and a worse exam after that (0) changed nothing.
- **A label can need a second line,** though a star doesn't make any line higher. In a window of 390 px, "Managed Agents Overview", "LangSmith Agent Server" and "Nightmare Mode" have no room for a label next to them, so their rows are higher with one. A star fits there.
- 230 of 252 pictures of the pages that this task shouldn't change are identical to those of 5AK. 18 are of an exam's results, and the other 4 differ in one or two pixels, which happens between two runs of the same version as well.
- The unit tests noticed 59 of 59 deliberate mistakes.
