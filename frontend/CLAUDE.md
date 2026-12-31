# Frontend

The quiz itself: React 19 and TypeScript, built with Vite, with plain CSS. Node 26 and npm.

- **Tests of one slice:** `npm --prefix frontend test -- src/features/take_quiz`. **Everything:** `make check-frontend`. **In a real browser:** `make e2e` ([e2e/CLAUDE.md](e2e/CLAUDE.md)).
- **`@opentelemetry/*` packages** stay at the versions that `@honeycombio/opentelemetry-web` asks for. `npm ls @opentelemetry/api` must show one version. With two, tracing stops without an error.

## Where code goes

| Path | What it holds |
|---|---|
| `src/features/<verb_noun>/` | One slice per user action |
| … `logic.ts` | Pure functions and types: no React and no browser APIs |
| … `<Name>Page.tsx`, … | Its components and hooks. `store.ts`, if it keeps something in the browser |
| … `styles.css` | Its styles. `src/app/global.css` lists all stylesheets |
| … `*.test.ts(x)` | Tests, next to the file they test. `test-helpers.tsx` has what several of them share |
| `src/app/` | Joins the slices. `routes.tsx` has one line per page. A page that needs several slices has a `<Name>Route.tsx`, which passes one slice to the other as a prop |
| `src/shared/` | `question_bank/`, `attempts/` (finished quizzes), `account/` (who is signed in), `quiz_settings.ts`, `grading.ts`, `ranks.ts`, `database.ts`, `telemetry.ts`, `api.ts`, and building blocks in `ui/` |

Import with `@/`, as in `@/shared/grading`. ESLint fails if a slice imports another one or `src/app/`, or if `shared/` imports a slice.

**Class names are global,** so a slice defines its own, and uses no other slice's. What several need, such as `.choice`, is in `src/shared/ui/styles.css`. `src/app/styles.test.ts` checks this.

## Data

- **The question bank** comes from `useQuestionBank()`. A newer one can arrive while a page is open. A running quiz keeps the questions that it started with.
- **Only `shared/database.ts` opens IndexedDB.** It says how to add a store. Never change or remove one, because older code still opens the database after a rollback, and in a tab from before a deploy.
- **Check what comes out of a store,** and ignore a format you don't know. Quizzes and attempts only ever gain optional fields: a higher `QUIZ_FORMAT` would throw away every visitor's unfinished quiz.
- **Each step in a quiz goes through `take`** in `useSavedQuiz`. It compares the quiz with the saved one first, because another tab may be ahead. In an account, `store.ts` also notes what is new, and `shared/account/send.ts` sends it in the background. A step that changes more than the answers needs a note there. If another device was faster, the account loads again, and `chooseQuiz` decides.
- **Calls to our API** go through `shared/api.ts` and TanStack Query.
- **Who is signed in** comes from `useAccount()`: an account, or `null`. Right after signing in, there is no page at all until the server has said who it is (`AccountProvider`).
- **Each account has a database of its own in this browser,** and so have visitors without one (`null`). So every function of a store takes the owner first, and a query key has it second: `["attempts", owner]`. A hook gets it from `useOwner()`.
- **Any other request that changes an account** goes through `inTurn` in `send.ts`, so none overtakes another.
- **On a new device, an account's history has to load first** (`LoadHistory`). So `useAttempts()` can also say `loading` or `error`.

## Keys, focus, and scrolling

- **Every control of a question has a key,** except links that lead away. No other page has any. Name it in `aria-keyshortcuts` and show it with `<KeyCap>`. `useShortcuts` does the rest, so no component listens to keys. [quiz-modes.md](../plan/spec/quiz-modes.md) says which key does what, and `src/app/keys.test.tsx` checks the other pages.
- **To move the focus, scroll too:** `focus({ preventScroll: true })`, then `scrollIntoView({ block: "nearest" })`. Safari often skips the scroll of a plain `focus()`.
- **A row that sticks to the window's edge** needs room in `scroll-padding`, or it covers what the page scrolls to. Its own buttons take that back with a negative `scroll-margin`.
- **`toggle` on a `<details>`** also fires after the first render and after a change from code, and React passes it on to the elements around it. So compare it with the state first.

## Look and words

- [design.md](../plan/spec/design.md) describes the look: plain, few words, nothing extra to load. Look at a changed page in both themes, and at 320 px.
- Colors are the variables at the top of `src/app/base.css`. Each has a light and a dark version.
- **The site is unofficial.** No text may suggest a connection with LangChain or the real exam. Its name and disclaimer are in `shared/disclaimer.ts`, and by hand in the root `README.md`.

## Tests

- Vitest's globals are off: import `test`, `expect`, and `vi`.
- `src/test-setup.ts` fakes what jsdom lacks, such as `showModal`. Only a real browser shows layout, scrolling, and whether a dialog holds the focus.
- **A test that presses keys** first calls `renderHook(useShortcuts)`, as `App` does.
- **Nobody is signed in,** unless `<AccountContext value={…}>` is around what a test renders. `openSite` in `src/app/test-helpers.tsx` opens the whole site, with a fake server behind it.
- **Once an account is signed out or deleted, a test file can't open its database,** so the next test needs another.
- **IndexedDB** exists only with `import "fake-indexeddb/auto"`. Without it, the app works from memory.
- **Shuffles:** with `Math.random` faked as 0, the first item moves to the end.
- A bank in a test has `format: BANK_FORMAT`. With another number, the test times out.

## Telemetry

- `recordAction` records what a visitor did. Call it in a handler or an effect, never while rendering. [observability.md](../plan/spec/observability.md) lists every span and attribute: keep it up to date.
- A new `VITE_` variable goes in `src/vite-env.d.ts`, `.env.example`, and the `Dockerfile`. Everyone can read it in the site's JavaScript.
