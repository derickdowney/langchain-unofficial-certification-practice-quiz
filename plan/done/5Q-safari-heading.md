# 5Q: Open every question and the results at their heading in Safari

**Needs:** 5M
**Implements:** plan/spec/quiz-modes.md (Both modes)
**Who:** agent; the owner reviews the change

## Goal
In Safari, the next question sometimes opens with its heading hidden under the banner or above the window, and so do the results. The visitor then lands in the middle of a question. Afterwards each question and the results open at their heading in every browser, however far down the page the visitor was.

## Read first
- Completion notes of 5M and 5P
- `QuestionCard.tsx` in `features/take_quiz/`, and `ResultsSummary.tsx` in `features/review_results/`
- The `scroll-margin-top` of both headings in `frontend/src/app/global.css`

## Today's behavior
Measured with the real questions at 320 × 568, 390 × 664 and 1280 × 500 px, in both modes. Each question was left from the bottom of the page, by a tap on "Next question" or with Enter:

| Engine | Questions with a hidden heading | Results with a hidden heading |
|---|---|---|
| WebKit (Safari) | 17 of 162 | 9 of 54 |
| Chromium and Firefox | 0 of 54 each | 0 of 18 each |

The heading gets the focus every time. But `focus()` is also what scrolls to it, and WebKit often skips that scroll when the page gets shorter, as it does when a short question follows a long one.

## Decisions
- **Scroll to the heading explicitly:** `focus({ preventScroll: true })`, then `scrollIntoView({ block: "nearest" })`. The "Next question" button already works this way (5M). `nearest` leaves the page alone when the heading is in view, as `focus()` does in the other browsers.
- **Two lines in each of the two places, and no shared helper.** They're two slices, and `shared/` is for three or more users.
- **Unit tests guard it, not an end-to-end test.** Those run only in Chromium, which never had the problem. Adding WebKit would mean one more browser to download on every CI run, for one check.

## Steps
1. Change the effect that focuses the heading in `QuestionCard.tsx` and in `ResultsSummary.tsx`.
2. In the unit tests of both, check that the page scrolls to the heading.
3. Add the behavior to plan/spec/quiz-modes.md, and the trap to plan/CONVENTIONS.md, because the history page (5G) will focus its heading too.

## Out of scope
- Running the end-to-end tests in WebKit

## Done when
- `make check` and `make e2e` pass.
- The measurement above gives 0 hidden headings in all three engines, and the heading still has the focus.
- Both unit tests fail with the old code.

## Completion notes
- With the fix, no heading was hidden in any engine: 0 of 162 questions and 0 of 54 results pages in WebKit, on the same visits as before.
- Both unit tests fail with the old code.
- Tested in Playwright's build of WebKit on a Mac, not on an iPhone or in Safari itself.
