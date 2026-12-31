# Unofficial LangChain Certification Practice Quiz

This website is free to use. Its questions are based on LangChain Academy's content, not on the actual exam, and are still under construction. The website has no affiliation with LangChain or the certification exam.

## What it is

A practice quiz for people preparing for the LangChain Academy certification exam. It is still being built, and the questions are not finished yet.

It has a React frontend, a FastAPI backend, and a PostgreSQL database, with every user action traced in Honeycomb.

## Run it locally

You need Docker, [uv](https://docs.astral.sh/uv/) and Node 26.

```bash
make setup
make migrate
make import-questions
```

Then start each of these in its own terminal, and open http://localhost:5173:

```bash
make dev-backend
make dev-frontend
```

Signing in works with WorkOS's emulator, without an account there. Start `make dev-workos` as well, and the backend with `make dev-backend workos=emulator`.

Tracing is optional: without Honeycomb keys in the two env files, the app runs and sends nothing.

`make check` runs every check that CI runs.

## How it's built

[CLAUDE.md](CLAUDE.md) shows where everything is. [plan/spec/](plan/spec/README.md) explains what the site does and why, and [plan/](plan/README.md) has what is left to do.
