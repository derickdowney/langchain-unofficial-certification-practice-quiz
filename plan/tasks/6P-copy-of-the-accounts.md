# 6P: Keep a copy of the accounts' quizzes

**Needs:** 6E
**Implements:** plan/spec/architecture.md
**Who:** agent; the owner makes the key, and tries a repair with the agent's help
**Status:** ready

## Goal
What people have saved in their accounts survives a mistake of ours, such as a migration that deletes too much. There is a copy from each of the last seven nights, and bringing quizzes back from one has been tried.

## Good to know
- **Sign-in is open to everybody since 6L.** Until this task is done, a mistake of ours can only be undone for 6 hours. So until then, no migration and no command may change or delete anything in `attempts` and `attempt_answers`.
- **Nothing keeps a copy today.** An account's quizzes are only in the database: signing out deletes the browser's copy. The questions are safe, because an import brings them back from `content/`.
- **A branch in Neon is a copy of the whole database,** made in a moment. The Free plan has room for ten, the original included. A branch can delete itself at a set time, at most 30 days later. Without a compute of its own, it uses no hours. (Neon's documentation, December 2026, like the rest about Neon here.)
- **The call:** `POST https://console.neon.tech/api/v2/projects/<project>/branches` with `{"branch": {"name": …, "expires_at": …}}` copies the default branch as it is now. Each name can exist only once. Its answer must not be printed, because it can have addresses in it, and the logs are public.
- **A key for one project** can change and delete everything in it, but not the project itself. So it's as secret as the database's address, and belongs next to it. The deploy role may already read everything below `/langchain-quiz/deploy/` (`infra/github.tf`), so nothing changes at AWS.
- **Only a job with `environment: production`** may use that role. `rollback.yml` is the shortest example.
- **GitHub's schedules** run the newest commit on `main`. A run can come late, or be left out when GitHub is busy. If one fails, GitHub sends an email to whoever last changed the schedule. After 60 days without a commit, it switches the schedule off.
- **Restoring the whole database from a copy would lose everything saved since.** It would also make our branch a child of that copy, and the questions' IDs could change: then `BANK_FORMAT` has to go up (backend/CLAUDE.md, "Shared with the frontend"). Bringing back the missing rows has none of these problems.
- **The runbook's commands were tried on 2026-12-31** with two local databases. All deleted quizzes came back, and what had been saved since then stayed. It also works if a table has got a new column since the copy, or if the mistake changed grades. A repair that fails changes nothing.

## Decisions
- **The copies are branches in Neon.** They cost nothing, need no new parts, and one can be opened within seconds.
- **One each night, kept for seven days.** So a mistake costs the quizzes of one day at most, if somebody notices it within a week. More nights don't fit: the original and seven copies leave two places, one for a copy made by hand and one for a repair.
- **Whoever plans to change or delete saved quizzes makes a copy by hand first.** The same workflow has a button for that.
- **A repair brings back the missing rows,** and never restores the whole database.
- **Not Neon's pay-as-you-go plan yet.** It can go back to any second of the last seven days, but each hour that the database is awake costs about 2.7 cents. Once the accounts need more than the free hours, its snapshots replace this workflow.
- **No copy outside Neon.** An export each night would take more and more of the free transfer, and needs new parts at AWS. If our project is deleted by mistake, Neon can bring it back for seven days, with its branches.
- **The About page says how long the copies last,** because it promises that everything can be deleted. Its last sentence about accounts becomes: "You can delete all of it here at any time. A week later, it's gone from my backups too."

## Steps
Steps 2 to 5 are done (2026-12-31).

1. **Owner:** in Neon's console, look at the project's **Branches**. With the original, at most two may exist. Then create a key. It belongs to the organization, not to the project: click your name at the top right, then **Manage** below "Organization", then **Settings → API keys → Create new**, and choose **Project-scoped**. Copy it, and store it:
   ```bash
   aws ssm put-parameter --profile langchain-quiz --type SecureString --name /langchain-quiz/deploy/NEON_API_KEY --value "$(pbpaste)"
   ```
   Then copy the project's ID from the project's **Settings → General**, and store it too. So it stays out of the public repository:
   ```bash
   aws ssm put-parameter --profile langchain-quiz --type String --name /langchain-quiz/deploy/NEON_PROJECT_ID --value "$(pbpaste)"
   ```
2. **The workflow** `.github/workflows/copy-database.yml`: each night at 4:17 in New York, and by hand. It prints the names of all copies and when each deletes itself, and nothing else from Neon's answers. Its script was tried with a fake Neon: busy, full, blocked, a wrong key, no key, and a copy that never gets ready.
3. **The runbook** `docs/runbooks/bring-back-quizzes.md`, with a link to it in `roll-back.md`. Unlike planned, it can tell who deleted quizzes themselves: Honeycomb has these requests, with the user's ID.
4. **The About page:** the new sentence, with a test.
5. **Documents:** architecture.md, sign-in.md, infra/README.md, a note in 8L about the 60 days, and the rule about making a copy first in backend/CLAUDE.md.
6. **After the push,** run the workflow by hand, and look at the copy in Neon's console.
7. **Owner, guided by the agent:** try a repair on the live site with a test account. Take a short quiz, make a copy by hand, clear the history, and bring the quiz back with the runbook.

## Out of scope
- The pay-as-you-go plan, and a copy outside Neon.
- A command that does the repair. It would have to guess what the mistake was.

## Done when
- `make check` and `make e2e` pass, and actionlint finds nothing in the new workflow.
- The run by hand is green, and Neon's **Branches** page shows the copy, with the time at which it deletes itself.
- The next morning, there is one that nobody started.
- The test account has its cleared quiz back.
