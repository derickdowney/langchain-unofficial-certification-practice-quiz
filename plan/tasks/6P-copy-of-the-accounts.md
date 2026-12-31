# 6P: Keep a copy of the accounts' quizzes

**Needs:** 6E
**Implements:** plan/spec/architecture.md
**Who:** agent, once the owner has decided
**Status:** outline

## Goal
What people have saved in their accounts survives a mistake of ours, such as a migration that deletes too much.

## Good to know
- **Sign-in is open to everybody since 6L.** The owner wanted it live before this task. Until this one is done, a mistake of ours can only be undone for 6 hours. So until then, no migration and no command may change or delete anything in `attempts` and `attempt_answers`.
- **Nothing keeps a copy today.** Before there were accounts, the database held only the questions, and an import brings those back from `content/`. An account's quizzes are only in the database: signing out deletes the browser's copy.
- **Neon's Free plan can go back by 6 hours at most,** and keeps one snapshot, made by hand. The pay-as-you-go plan can go back by 7 days, for $0.20 a month for each GB. It also makes snapshots by itself and keeps them for up to 35 days, for $0.09 a month for each GB (Neon's documentation, December 2026).
- **After going back to an earlier point,** raise `BANK_FORMAT` (backend/CLAUDE.md, "Shared with the frontend") and push. Until then, the image (4O) and the browsers have questions with IDs that the database doesn't know any more, or gives to other questions later.
- **The repository is public, and so are the files that its workflows keep.** A copy has WorkOS's user IDs and what people answered. So it can't be there.
- **Whoever deletes their account** (6K) must also disappear from the copies, at the latest after some weeks. The About page promises "You can delete all of it here at any time." So once there are copies, it has to say how long they last.

## To decide
- **How much may be lost?** A suggestion: one day.
- **Where does the copy go?** A suggestion: once a day, a workflow writes one into a private S3 bucket, which deletes it after 30 days. That costs a few cents a month. If the site needs the pay-as-you-go plan anyway, its snapshots are simpler.
- **Who tries to bring one back,** and how often? A copy that nobody has tried isn't one.
