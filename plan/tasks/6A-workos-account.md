# 6A: Create the WorkOS account and AuthKit setup [you]

**Needs:** 4C
**Implements:** plan/spec/sign-in.md, plan/spec/disclaimer.md
**Who:** the owner, guided by an agent
**Status:** outline

## Goal
WorkOS is ready for sign-in, in development and in production, before the code of 6B arrives.

## Good to know
- Choose the path of the sign-in callback, under `/api`. 6B uses it. In development it goes through the Vite server: `http://localhost:5173/api/...`.
- The keys and a cookie password for development go in `backend/.env`, and the ones for production in Parameter Store, as `/langchain-quiz/production/<NAME>`. The owner puts them there. Never ask for one in the chat.
- Every push to `main` deploys, so production needs its keys before 6B is pushed.
- The app's name on the sign-in page must say "unofficial".
