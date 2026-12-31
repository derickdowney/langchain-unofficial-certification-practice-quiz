# Roll back production

Use this when the site broke after a deploy: it puts the previous version of the app back live in
under a minute, with the questions that it had. Each deploy that changes the app or the questions is
a numbered version of the Lambda function, and visitors get whichever version the alias `live`
points at. A rollback only moves that alias.

**If only a question is wrong,** correct it in `content/` and push that instead.

**To see whether it started with a deploy,** look at a graph in Honeycomb's `production` environment.
Every deploy and every rollback is a vertical line there, a marker. Its text says which commit or
version went live, and links to GitHub.

## On GitHub (from a phone too)

1. Open the repository's **Actions** tab, on github.com or in the GitHub app.
2. Pick **Roll back production**, then **Run workflow**, and keep the branch `main`.
3. Leave **version** empty to go back one version. Type a lower number instead if the version before
   is no better than the live one:
   - It runs the same code, because the last push changed only questions, or its commit was released
     more than once by hand.
   - It's the one that you rolled back from earlier, and the fix that's live now didn't help.

   The commands below show which commit a version runs.
4. Run it. It checks that the older version answers its health check, moves `live` to it, then
   checks https://langchain-quiz.com/api/health. If the older version doesn't answer, nothing
   changes, and the run fails with a message saying so.

## With the AWS CLI

```bash
aws login --profile langchain-quiz
# The version that is live now:
aws lambda get-alias --profile langchain-quiz --function-name langchain-quiz --name live --query FunctionVersion --output text
# Which commit a version runs: the image's tag is the commit.
aws lambda get-function --profile langchain-quiz --function-name langchain-quiz --qualifier <version> --query Code.ImageUri --output text
# Put a version live:
aws lambda update-alias --profile langchain-quiz --function-name langchain-quiz --name live --function-version <version> > /dev/null
```

## Afterwards

- **The next push to `main` deploys the newest code again,** so the fix must be in it. Until then,
  don't push anything else.
- To bring the newest version back without a new commit, run the **CI** workflow by hand on `main`
  (Actions → CI → Run workflow), with **release** ticked. Its deploy job puts the newest commit live
  again. Without the tick, it would release nothing if the older version has the same code and the
  same questions.
- A rollback doesn't undo migrations. That's why every migration must work with the old code too
  (backend/CLAUDE.md, "Database").
- **If the bad version has deleted or changed quizzes in the accounts,** a rollback only stops that.
  [Bring them back from a copy](bring-back-quizzes.md).
- ECR keeps the last 10 images. An older version than that can't run any more, and the rollback
  refuses it.
- A rollback doesn't help when the database is the problem, for example when Neon's free hours ran
  out. Then only the accounts are affected. It doesn't help either when AWS paused the project at
  its spend limit (plan/spec/architecture.md).
