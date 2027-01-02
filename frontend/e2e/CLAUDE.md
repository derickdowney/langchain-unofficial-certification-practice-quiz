# End-to-end tests

Playwright runs the built app and the real API. `make e2e` runs all of it and needs Postgres (`make db-up`). For one test: `make e2e args="-g 'part of its name'"`.

- **One file per topic:** `quiz` (from start to end, and how a question looks), `exam`, `practice` (its options), `keyboard`, `phone`, `saving` (a second visit, a reload, two tabs, the API down), `history`, `account` (everything with a signed-in user) and `page` (icon, theme and the About page). The files run side by side, so a new topic gets a new file.
- **They never read `content/`,** so real questions can't break them. They use the 10 placeholder questions in `content/` in this folder, in a database of their own, `quiz_e2e`. The API has them in a file too, as in production. `helpers.ts` lists these questions with their answers, and has what several tests use.
- **To see these questions in the dev app,** run `uv run --directory backend python -m bootstrap.cli import-questions --content-dir ../frontend/e2e/content`. `make import-questions` brings the real ones back.
- **They have their own ports,** 8001, 8002 and 4173, so the dev servers can run at the same time. Two runs at once can't.
- **Every test starts in a clean browser,** so `acceptDisclaimer` comes first.
- **`signIn(page)` signs in a new user,** and gives back their email address. It goes through the page of WorkOS's emulator, on port 8002, so no test needs the real WorkOS. `signIn(otherPage, email)` in another context is the same person on another device. If the browser has quizzes by then, a dialog asks about them.
- **Tests with a user belong in `account`,** because the tests of one file run one after the other. `breakWorkOSOnce` lets the emulator fail once, no matter who asks, so a sign-in in another file could get that answer. So could one in another browser: run one after the other.
- **Before a reload or `goBack()`, read what is on the page.** The app saves each step in the background, so a reload right after a click can lose the last one. And a new quiz opens a moment after the click, so `goBack()` could come before it. No visitor is that fast.
- **They run in Chromium,** and so does CI. Safari and Firefox differ in focus, scrolling and what sticks to the window's edge. After a change to one of these, also run `make e2e browser=webkit` and `make e2e browser=firefox`. The first run downloads that browser.
- **A test that fails leaves a recording** in `frontend/test-results/`, and the next run deletes it. If the failure is a rare one, copy it first: `npx playwright show-trace` opens it.
- **Press Tab with `pressTab`:** Safari needs ⌥Tab.
- **GitHub's font is wider than a Mac's,** by about an eighth. A text that just fits here can need another line there, and then everything below it moves. Verdana is as wide: after a change to a text or to the layout, put it in `app/base.css` for a moment, and run the tests in Chromium. A failure there would stop the deploy. What has to fit on a phone is tested in Arial, because no phone has such a wide font.
- **The Back button always loads the page anew here,** because Playwright switches the browser's page memory off. What a page does when it comes back from there (`pageshow`) is in the unit tests.
- **Test here what jsdom can't show:** layout, scrolling, what covers what, the browser's own keys, and a reload. Everything else belongs in a unit test, which is much faster.
- They are type-checked without the DOM's types. `toHaveCSS` reads a style, also of `::before` with `{ pseudo: "before" }`.
