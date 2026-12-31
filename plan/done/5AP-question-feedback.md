# 5AP: Submit feedback for a question

**Needs:** nothing
**Implements:** plan/spec/quiz-modes.md, plan/spec/design.md, plan/spec/observability.md
**Who:** agent; the owner looks at the result
**Status:** ready

## Goal
Every question has a small link, "Submit feedback for this question". It opens a form on GitHub that already knows which question it's about. The visitor has to describe what about it is wrong or unclear, and to suggest something better: another wording, other answers, another explanation or a new question. Whoever wants to can add sources.

The owner doesn't want to look after the questions by hand. Whether and how the issues are answered automatically isn't decided (5AQ). This task works without that: the issues then wait.

## Good to know
- **The form is a file,** `.github/ISSUE_TEMPLATE/question.yml` (GitHub calls it an issue form). The repository has none yet. It works as soon as it's on `main`, minutes before the deploy brings the link.
- **A link can fill in the form's text fields,** by their `id`: `…/issues/new?template=question.yml&title=…&question=…`. It can't choose in a dropdown.
- **Never put `labels=` in the link.** Visitors have no right to set labels, and would get a 404. The form sets its label itself, but only if that label exists already.
- **GitHub's own label `question` means something else:** "Further information is requested".
- **A visitor needs a GitHub account.** If they aren't signed in, GitHub asks them to, and keeps the link (tried on 2026-12-31).
- **A link of 6,000 characters works, and one of 7,500 doesn't** (tried on the same day).
- **`BankQuestion` has what the link needs:** `id`, which never changes, and `revision_id`. An older quiz can show an older version of a question, and `GET /api/question-revisions?id=<revision_id>` gives that version back.
- **An exam says nothing about right or wrong until the results.** Everybody can read a link's address, so it may not have the answers or the explanation in it.
- **After an exam, the results are the first place that shows the right answer.** So many mistakes will be noticed there. `ReviewedQuestion.tsx` shows the questions in the results and in the history.
- **The owner turned down flags on questions** (5H), because they made a minimal site more complicated. So this must be quiet: one line of text, and no box or icon.
- **On a phone,** `.question-card` is a flex column whose `.answer-row` comes last (`order: 1`). What follows the explanation in the page is therefore above that row by itself.
- `frontend/CLAUDE.md` is full (1,499 of 1,500 tokens).

## Decisions
- **It's the last line of a question,** below the explanation: small, gray (`--faint`) and underlined. It's there before the answer too, because a question can be unclear from the start.
- **Its text is the owner's own.** Show them a shorter one next to it, such as "Suggest a change", because the site has few words.
- **It's in both modes, in the results and in the history.** The list on the progress page does without, because it leads to the quizzes.
- **It has no key,** like everything that leads away from a question (design.md, "The keys"). It opens a new tab, so the quiz stays where it is.
- **The link holds the `id`, the `revision_id`, and the start of the question's text as the title.**
- **Only the sources are optional.** The visitor has to choose what the matter is, describe it, and suggest something better. The owner decided this, because a choice from a list alone says too little to act on. The description needs at least 30 characters, so that "The answer is wrong" (19) isn't enough. The suggestion has no minimum, because a short one can say it all. GitHub checks this before it sends the form.
- **`FeedbackLink` is in `shared/ui/`,** next to `Explanation`. The quiz and the results both show it.

## Steps
1. Ask the owner whether you may create the label, then: `gh label create "quiz question" --description "Feedback on a question of the quiz"`.
2. Write the form. The owner checks its words:
   ```yaml
   name: Feedback on a question
   description: It's wrong or unclear, or you know a better one
   labels: ["quiz question"]
   body:
     - type: markdown
       attributes:
         value: Thank you! What you write here is public, and may become part of the quiz. Please don't write anything that comes from the real exam.
     - type: input
       id: question
       attributes:
         label: Question
         description: The link has filled this in. Please leave it as it is.
       validations:
         required: true
     - type: dropdown
       id: matter
       attributes:
         label: What's the matter?
         options:
           - The answer is wrong
           - Another answer is right too
           - It's unclear
           - It's out of date
           - The explanation is wrong or unclear
           - I have a better idea
       validations:
         required: true
     - type: textarea
       id: details
       attributes:
         label: What about this question is wrong or unclear?
         description: Say which part you mean (the question, an answer, or the explanation), and why.
       validations:
         required: true
         min_length: 30
     - type: textarea
       id: sources
       attributes:
         label: Sources relevant to this question, answer, or explanation
         placeholder: https://docs.langchain.com/…
     - type: textarea
       id: suggestion
       attributes:
         label: Your suggestion
         description: A better wording, other answers, another explanation, or a new question
       validations:
         required: true
   ```
3. Write the link's address as a pure function in `frontend/src/shared/`, with `URLSearchParams`. The field `question` gets `<id> (revision <revision_id>)`, and the title gets the first 80 characters of the prompt. The repository's address is in `SiteFooter.tsx` and `AboutPage.tsx` already. This is its third user, so it moves to `shared/` too.
4. Add `FeedbackLink.tsx` with its style in `shared/ui/styles.css`, and show it at the end of `QuestionCard.tsx` and `ReviewedQuestion.tsx`.
5. A click records `recordAction("question.feedback", …)` with `question.id` and `question.revision_id`. Clicks without an issue then show whether the form puts people off.
6. The About page asks visitors to "open an issue on GitHub". Those issues don't say which question they mean. Suggest to the owner: "If a question is unclear, incorrect, or outdated, please use the link below it. Thank you!"
7. Correct the spec: quiz-modes.md ("Both modes"), design.md (the look, and the list of what has no key) and observability.md (the new span).
8. Have it running at http://localhost:5173 and ask the owner to look, before anything is staged: before and after an answer, in the results, in both themes, and at 320 px.

## Out of scope
- Answering the issues, and changing questions (5AQ, if the owner wants it)
- Feedback without a GitHub account. It would need a form of our own, a route in the backend, and protection against spam. Think about it again if the clicks from step 5 rarely become issues

## Done when
- `make check`, `make e2e` and `make e2e browser=webkit` pass.
- A test shows that during an exam, the link's address has neither an answer nor the explanation in it.
- On a phone, "Next question" is where it was, and the explanation and the missed choices still come into view after an answer.
- After the push, the link on the live site opens the form with the question and the title filled in. **The owner** tries it on a computer and on their iPhone, because the GitHub app may open such links itself.
- GitHub doesn't send the form while "What about this question is wrong or unclear?" is empty or has only a word or two, or while the suggestion is empty. **The owner** tries it.
- An issue that the owner sends has the label `quiz question`. Leave it open if it's a real one.

## Outcome
Done on 2026-12-31. What differs from the plan:
- **The link says "Suggest a change to this question".** The owner chose that after seeing both texts next to each other. The form has the same name.
- **The question's `id` has a required field of its own, "Question ID",** and the link fills it in. Some IDs give the answer away, also during an exam, such as `agent-equals-model-plus-harness`. The owner knows that, and finds the ID more important: the quiz is only for practice. So the test for exams under *Done when* was dropped.
- **The revision isn't in the form,** so that the field has nothing but the ID. The span `question.feedback` has both.
- **The title is the question's whole first line,** at most 256 characters, as GitHub allows. The longest so far has 146, so nothing is cut.
- **The repository's address isn't shared.** The About page no longer has it, so only the footer and `shared/feedback.ts` do.
- **A unit test compares the link with the form's file.** GitHub says nothing about a field that it doesn't know, and the ID would just be missing.
- **The CSS around a question got simpler:** the link is always the last line, and makes the room that the explanation needed on a phone. After the same 30 questions, the old and the new version showed exactly the same, in two sizes and two browsers.
- **Left for after the push:** the owner tries the form, as in *Done when*.
