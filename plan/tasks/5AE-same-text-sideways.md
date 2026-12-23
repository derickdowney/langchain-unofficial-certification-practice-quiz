# 5AE: Keep the text sizes on an iPhone held sideways

**Needs:** 5Z
**Implements:** plan/spec/design.md
**Who:** agent; the owner looks at the result on their iPhone

## Goal
When the owner turned their iPhone sideways, "Practice options" became larger than "Practice Mode" above it, and so did a lot of other text. They like the sizes that the text has upright. Asked for on 2026-12-23.

## Read first
- The top of `frontend/src/app/global.css`

## Decisions
- **`-webkit-text-size-adjust: 100%` for the whole page.** Safari on an iPhone enlarges the text of every block that is wider than the phone held upright, unless the page sets this. "Practice options" is such a block, and "Practice Mode" isn't.
- **No sizes of our own for a phone held sideways.** Every text keeps the one it has upright.

## Steps
1. Set it on `html` in `global.css`.
2. An end-to-end test that the page still has it, because no browser in the tests enlarges text.
3. Update plan/spec/design.md.

## Out of scope
- Another layout for a phone held sideways

## Done when
- `make check` and `make e2e` pass.
- The built stylesheet still has the setting, with its prefix. Safari doesn't know it without one.
- The owner has turned their iPhone.

## Completion notes
- **The cause is in WebKit's source:** `RenderBlockFlow::adjustFontSizes` leaves a block alone if it's no wider than the screen held upright, and leaves text alone if this setting isn't `auto`. For one line of text, it turns 16 px into 23.
- With that rule applied to our pages, 734 px wide as on an iPhone 15 held sideways, the text that grew was: "Practice options" and the hint in it, the question with its choices, the results with the review, and the history. Upright, nothing grew.
- Not seen on an iPhone: Playwright's WebKit is the one for the Mac, which has neither the rule nor the setting.
