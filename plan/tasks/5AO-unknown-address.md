# 5AO: A page for addresses that don't exist

**Needs:** 5T
**Implements:** plan/spec/design.md
**Who:** agent; the owner looks at the result
**Status:** outline

## Goal
Someone who opens an address that the site doesn't have, such as https://langchain-quiz.com/quizz, sees a short page that says so, with a link to the start. Today it's "Unexpected Application Error! 404 Not Found", in React Router's own style.

## Good to know
- **The server answers 200 with the app's page** for every unknown address that a browser opens, also below `/api/`. So only the app can tell that the address is wrong.
- **The banner and the footer are outside the router** (`frontend/src/app/App.tsx`), so they're there in any case.
- **React Router shows the same kind of page after a crash** while a page is rendered. That one needs other words, and a way to load the site again.
