# 5V: Remove the logo, and make the Enter key the browser tab's icon

**Needs:** 5S, 5U
**Implements:** plan/spec/design.md
**Who:** agent; the owner reviews the change

## Goal
The logo, a Gothic "u" on a dark block, looks too much like Unreal Engine's. Afterwards the start page has no logo, and the browser's tab shows the Enter key from "Start quiz".

## Read first
- Completion notes of 5S and 5U
- plan/spec/design.md

## Decisions
- **The owner chose this** after seeing the header without a logo, and with a key or a list of choices as the logo.
- **The icon is the whole key, not just the arrow,** so it has its own background on light and dark tabs.

## Steps
1. Remove `Logo` and its styles, and let the site's name use the whole width.
2. Replace `frontend/src/app/icon.png`.
3. Update plan/spec/design.md.

## Out of scope
- A dark version of the icon, and an icon for a phone's home screen

## Done when
- `make check` and `make e2e` pass.
- The icon is readable at 16 px on a light and a dark tab.
- The start page looks right on a phone and a wide window, in both themes.

## Completion notes
- The name can now be larger on a phone, because it has the logo's room too. It still takes two lines there. In a wide window it fits on one.
- The icon was checked at 16 and 32 px in Chromium, on normal and sharp screens, but not in a real tab.
