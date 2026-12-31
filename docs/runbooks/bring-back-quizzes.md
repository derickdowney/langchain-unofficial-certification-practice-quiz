# Bring quizzes back from a copy

Use this when a mistake of ours has deleted what people saved in their accounts. It puts back what is
missing, and leaves alone what has been saved since.

**First stop the mistake.** If a deploy brought it, [roll back](roll-back.md).

## 1. Get the right copy

Open the project at https://console.neon.tech and go to **Branches**.

- **The mistake was less than 6 hours ago:** click **New branch** and choose "Branch data and schema
  from a past point in time", a minute before the mistake. Turn **Auto-delete** off. Then nothing
  gets lost.
- **It was longer ago:** take the last `copy-…` from before the mistake. There is one from each of
  the last seven nights, and its name has the time in UTC.
  1. Choose **Update expiration** and take it away, so that the copy doesn't delete itself meanwhile.
  2. Select the copy at the top of the sidebar. Under **Postgres database → Computes**, click **Add a
     compute**.

## 2. Open both databases

This terminal and all its files are gone once you leave it:

```bash
docker run --rm -it postgres:18 bash
```

Paste the next line into it. It asks for two addresses: first the copy's, then production's. Both are
behind **Connect** in Neon's console, and begin with `postgresql://`. Paste each one and press Enter.
Nothing shows up while you do.

```bash
for name in COPY MAIN; do read -rsp "Address of $name: " "$name"; echo; done
```

## 3. Look first

This only reads. It lists the accounts that miss quizzes which are in the copy:

```bash
psql "$COPY" -c '\copy attempts to attempts.csv csv header' -c '\copy attempt_answers to answers.csv csv header'
cat > load.sql <<SQL
create temp table old_attempts (like attempts including defaults) on commit drop;
create temp table old_answers (like attempt_answers including defaults) on commit drop;
\copy old_attempts ($(head -1 attempts.csv)) from attempts.csv csv header
\copy old_answers ($(head -1 answers.csv)) from answers.csv csv header
SQL
psql "$MAIN" -1 -v ON_ERROR_STOP=1 -P pager=off -f load.sql -c "
  select user_id, count(*) as missing, min(started_at), max(started_at) from old_attempts
  where (user_id, quiz_id) not in (select user_id, quiz_id from attempts)
  group by user_id order by missing desc"
```

**Some of them may have deleted their quizzes themselves.** Honeycomb shows who, in the environment
`production` and the dataset `langchain-quiz-api`: `COUNT` where `http.method` = `DELETE` and
`http.status_code` = `204`, grouped by `name` and `app.user.id`, since the time of the copy.

- **`DELETE /api/me`: never bring these back.** The account is gone, so nobody could delete its
  quizzes any more. The same goes for everybody who isn't in WorkOS under **Users**.
- **The other two:** leave them out as well, unless the mistake hit the same account. Then bring its
  quizzes back, because that person can delete them again.

## 4. Bring them back

Put the accounts that the mistake hit into the first line:

```bash
ACCOUNTS="'user_1', 'user_2'"
psql "$MAIN" -1 -v ON_ERROR_STOP=1 -f load.sql -c "
  with back as (
    insert into attempts select * from old_attempts where user_id in ($ACCOUNTS)
    on conflict do nothing returning id
  )
  insert into attempt_answers
  select old_answers.* from old_answers join back on back.id = attempt_id"
```

The last line says how many answers came back, such as `INSERT 0 540`. If there is an error, nothing
has changed. A second run is harmless, and says `INSERT 0 0`.

**If the mistake changed rows and didn't delete them,** the statement must be an `update` that takes
the old values. For example, this one repairs the grades:

```bash
psql "$MAIN" -1 -v ON_ERROR_STOP=1 -f load.sql -c "
  update attempt_answers a set correct = o.correct from old_answers o
  where (a.attempt_id, a.position) = (o.attempt_id, o.position) and o.correct is not null"
```

## 5. Afterwards

- Each account has its quizzes again at its next page load.
- Type `exit` to leave the terminal.
- Delete the branch in Neon. It takes one of only ten places, and nobody can delete their quizzes
  from it.

## If the whole database is broken

Only then restore all of it, in Neon's console under **Postgres database → Backup & Restore**.
Everything that people have saved since that moment is lost.

The questions can have other IDs afterwards. So raise `BANK_FORMAT` (backend/CLAUDE.md, "Shared with
the frontend") and push. Until then, the site and the browsers still have the questions with the old
IDs.
