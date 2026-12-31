# 8L: Take down the "Under construction" signs

**Needs:** 8K
**Implements:** plan/spec/disclaimer.md
**Who:** agent, once the owner says that the site is done
**Status:** outline, only when the owner asks

## Goal
The live site has its normal disclaimer, and search engines may list it.

## Good to know
- The normal wording is in disclaimer.md. The live one is in `frontend/src/shared/disclaimer.ts`, and by hand in the root `README.md`.
- The label is `SITE_STATUS`, on the start page and on the one right after signing in (`SigningIn.tsx`). Its margin in `shared/ui/styles.css` is also the gap below the site's name, which then needs one of its own.
- Do 4N first. Until then, a few visitors in the same moment are too many for the live site.
- `noindex` is a tag in `frontend/index.html`.
- Rename the key `disclaimer-accepted` (`Disclaimer.tsx`), so that everyone sees the new text once.
- Once the site is done, 60 days can pass in which nothing happens in the repository. Then GitHub switches off the nightly copies of the database (`copy-database.yml`, 6P). Tell the owner how to switch them on again: under **Actions**, with **Enable workflow**.
- Afterwards, ask the owner once whether they want to look at alerts again (4F).
