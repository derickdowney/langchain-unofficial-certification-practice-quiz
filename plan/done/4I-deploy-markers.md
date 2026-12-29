# 4I: Show deploys in Honeycomb

**Needs:** 4D
**Implements:** plan/spec/on-call.md ("Deploys are visible")
**Who:** agent, with one step for the owner

## Goal
Every deploy and every rollback puts a marker, a vertical line, on Honeycomb's graphs. Whoever looks into a problem then sees at once whether it started with a deploy, which is the most common cause.

## Good to know
- The work is in the `deploy` job of `.github/workflows/ci.yml` and in `.github/workflows/rollback.yml`. Their comments explain each step.
- The repository is public, and so are the logs. GitHub masks only secrets and what `::add-mask::` names.

## Steps
1. **Owner:** in Honeycomb's `production` environment, create a **configuration key** named `deploy-markers`, with only the permission "Markers" (the API's documentation calls it "Manage Markers"). An ingest key can't create markers. Only a team owner can create this kind of key. Then store it, in your own terminal:
   ```bash
   aws ssm put-parameter --profile langchain-quiz --type SecureString --name /langchain-quiz/deploy/HONEYCOMB_MARKER_KEY --value "$(pbpaste)"
   ```
   The deploy role can already read everything under `/langchain-quiz/deploy/`.
2. In the `deploy` job, right after the new version goes live, and only when there is one:
   - read the key and mask it with `::add-mask::`
   - send `POST https://api.honeycomb.io/1/markers/__all__` with the header `X-Honeycomb-Team`. `__all__` puts the marker on every dataset of the environment, so it shows on both the browser's and the API's graphs.
   - the body: `type` is `deploy`, `message` is the short commit SHA and the first line of the commit message, and `url` is the commit on GitHub

   Build the JSON with `jq -n --arg`, because commit messages contain quotes. Pass the commit message in through `env:`, never as `${{ }}` inside the script, where its text could run as a command.
3. Do the same in `rollback.yml`, with the type `rollback` and a message that names both versions, e.g. `Back to version 12 (was 13)`. Honeycomb gives each type its own color.
4. A marker that can't be sent must not fail the deploy: the site is already live by then. Use `curl --fail --max-time 10`, and on an error print a `::warning::`.
5. In `docs/runbooks/roll-back.md`, say that the markers show whether a problem started with a deploy.

## Out of scope
- Showing deploys in PagerDuty, which is on hold (4F)
- A marker for game days. It would give the drill away (4J).
- Markers for imports that only change questions

## Done when
- `docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint:latest` reports nothing.
- After a deploy and after a rollback, the owner sees both markers in Honeycomb's `production` environment, on a graph of either dataset, and a click on the deploy's marker opens the commit. Deploy again afterwards, so that the newest version is live.
- With a wrong parameter name, tried on purpose once, the deploy still succeeds and shows a warning. Change it back.
- The log doesn't show the key.

## Outcome
- **Done on December 29, 2026** (`0cda473`). After two releases and a rollback, the owner saw all the markers on the graph of each dataset, and on the one for all of `production`.
- **Not as in step 2:** the commit's title comes from `git log`, and not from GitHub's event through `env:`. A release by hand has no commit in its event, so its marker would have had no title.
- **Not in the steps:** a rollback's marker has a link too, to its run on GitHub.
- **Instead of trying a wrong parameter name,** we released once before the key existed. The new version went live, and the deploy showed the warning.
- **The key isn't in the public logs** of any of these runs.
- **Honeycomb's documentation says** that the markers of an environment are hidden on the graph of a single dataset by default. The owner saw them there all the same.
- **Found on the way:** every release makes a new version, even of the same commit. So the version before the live one isn't always a better one. The runbook now says when to type a number.
