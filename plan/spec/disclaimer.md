# Unofficial site: the disclaimer

This site is a personal project. LangChain is a registered trademark of LangChain, Inc., and the site's name and address both contain it, so a visitor could easily take the site for an official one. The site therefore says clearly, and often, that it isn't.

## The wording
- **The site's name:** **Unofficial LangChain Certification Practice Quiz**
- **Short form,** for the banner: **Not affiliated with LangChain**
- **Full form:**
  > This website is free to use. Its questions are based on LangChain Academy's content, not on the actual exam. The website has no affiliation with LangChain or the certification exam.

**Live now: the "under construction" wording** (decided in task 4A). It stays until the owner says the site is done, when task 8L removes it:
- **A label** below the site's name on the start page: Under construction
- **Full form,** in place of the one above:
  > This website is free to use. Its questions are based on LangChain Academy's content, not on the actual exam, and are still under construction. The website has no affiliation with LangChain or the certification exam.

The texts were longer until December 2026, and filled most of a phone's first screen. Task 5P shortened them without dropping a point. Keep them short.

Keep all of them in one place in the frontend, so that every page shows the same words.

## Where it appears
- **On the start page:** a dialog covers it until the visitor chooses "I understand". Nothing else counts, not even the link in the dialog, and every quiz starts on this page. The dialog shows the site's name and the full form. The browser remembers the choice, so the dialog doesn't come back on every visit. It fits in a phone's window without scrolling.
- **No other page has that dialog by itself.** Its link, "Learn more", leads to the About page, for who makes the site and why. Back on the start page, the dialog is there again.
- **On every page:** a banner at the top shows the short form, with a "Details" link that opens the full form again. It can't be dismissed, and it takes one line on a phone.
- **The browser tab's title and the main heading** are the site's name.
- **The About page** starts with it, in the owner's own words (`AboutPage.tsx`). What an account keeps is at its end ([sign-in.md](sign-in.md#deleting-an-account)).
- **Search results and link previews:** the page's description and its Open Graph tags include the site's name and the full form.
- **The repository:** a `README.md` at the root starts with the site's name and the full form. The API's title says "unofficial" too.
- **Where visitors sign in** (from task 6A): the title of WorkOS's page is "Sign in to Unofficial LangChain Certification Practice Quiz". The emails with the code, and GitHub's page, have the site's name too.

## Rules that keep it true
- No question comes from the real exam, and none is written from anyone's memory of it.
- The site never uses LangChain's logo, or colors and styling that copy LangChain's own sites.
- Every question is free to everyone. The site doesn't promise that it will never take money, because it may accept donations one day (see "Donations" below), and it doesn't call itself a non-profit, which suggests a registered organization.
- Until the owner says the site is done, it is public but marked as under construction: it shows that wording, and asks search engines not to list it (`noindex`). The owner chose this over hiding the site behind a password or waiting to go live (task 4A), and kept `noindex` when the first real questions went live.

## LangChain's blessing
The owner will email LangChain a link and ask for their blessing once the site works (task 5L), before sharing it widely.
- The email says that the site is free, and asks about three things:
  - using the LangChain name in the site's name and address
  - basing the questions on LangChain Academy's content
  - accepting optional donations towards the running costs one day
- If LangChain objects to the name, the site changes it. The domain is a single Terraform variable and the site's name is in one place, so that stays a small job.
- A blessing doesn't make the site official. The disclaimer stays unless LangChain asks for different wording.

## Donations (future)
An idea for later, with no task in the plan. If the site becomes popular enough to cost real money, it could accept donations to help pay for its servers.
- Donations are optional, and the site says what they pay for.
- Nothing is locked behind them: everyone gets the same questions and features.
- There are no ads and no paid features.
- They start only after LangChain has been asked about them.
