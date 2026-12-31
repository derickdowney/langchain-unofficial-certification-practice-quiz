# 6A: Create the WorkOS account and AuthKit setup [you]

**Needs:** 4C
**Implements:** plan/spec/sign-in.md, plan/spec/disclaimer.md
**Who:** the owner, guided by an agent
**Status:** ready

## Goal
WorkOS is ready for sign-in, in development and in production, before the code of 6B arrives. Every push to `main` goes live, so production needs its keys before 6B is pushed.

## Good to know
From WorkOS's documentation and its Python SDK 11.1.1, read on 2026-12-29:
- **WorkOS has two separate environments,** Staging and Production. Staging is free, but their terms don't allow real visitors there, and its emails start with `[STAGING]`.
- **Production needs no payment card.** WorkOS's guide says that it does, but its billing page says: "Production is free for AuthKit. Add a payment method for SSO, Directory Sync, and paid products." AuthKit is free up to a million users a month. These cost money: Radar after 1,000 checks a month, a domain of our own ($99 a month), company sign-in (SSO), directories and log streaming.
- **The cookie password must be a Fernet key:** 32 random bytes in *URL-safe* base64. WorkOS's guide asks for 32 characters or `openssl rand -base64 32`. The first never works in Python, and the second fails 3 times out of 4, because of a `+` or `/`.
- **The name of the app isn't on the sign-in page.** It's only in the emails. The page has a title of its own, and so has the sign-up page.
- **A visitor is signed out after 2 days without a visit,** unless that is changed.
- **In Staging, GitHub, Google, Microsoft and Apple are on from the start,** with WorkOS's own credentials. For our code they're all the same. But in Production each one needs a registration of our own. Google's is free, and shows our name only after a review. Microsoft's has a secret that expires after 24 months at most. Apple's needs a membership for $99 a year, and a visitor who hides their email there would get a second account when they sign in with a code.
- **The app ignores settings that it doesn't know** (`extra="ignore"` in `backend/bootstrap/settings.py`, with a test), and may read every parameter below `/langchain-quiz/production/`. So the new ones can be there before 6B, and need no Terraform.
- **Until 6B, a sign-in ends on an error page of ours:** the callback's address shows "Unexpected Application Error! 404 Not Found" below the site's banner. A `code` in the address bar is the sign that WorkOS did its part.

## Decided by the owner on 2026-12-29
- **Visitors sign in with a six-digit code by email, or with GitHub.** No passwords. Google can be added later without code.
- **Everything that costs money stays off.** The owner had agreed to add a payment card, but it isn't needed.
- **The title of the sign-in page** is "Sign in to Unofficial LangChain Certification Practice Quiz".
- **Signed in for up to a year, and for 60 days without a visit,** because people take breaks from studying. If WorkOS allows less, the most that it allows.
- **The page looks like the site:** its colors, its tab icon, and light or dark like the device. Its logo is the tab icon, drawn larger: one file with a transparent background, for light and dark. GitHub's page has the same one.

## Decisions
- **All four settings are in one place for each environment,** although the client ID and the address aren't secret: every visitor sees them in the address bar.
- **Staging gets only what a local trial needs.** The look and the lifetimes are set in Production, where they count.
- **Of the stored values, only the key is tried here** (step 5). In 6B the owner signs in on the live site right after the push. If another value is wrong, no visitor notices, because no page has the link yet.

## Steps
The owner never pastes a key into the chat. The agent sees names and results, never values.

1. **Agent:** add the four names to `backend/.env.example`, empty, and to `backend/.env`, with a cookie password that nobody sees, and the address `http://localhost:5173/api/sign-in/callback`. Read `.env` only by its names.
2. **Owner:** sign up at workos.com, with the team name "Unofficial LangChain quiz". Turn on two-factor sign-in for the dashboard.
3. **Owner, in Staging:**
   - *Applications*, the default one, *Redirects*: the three addresses for development.

     | Type | Development | Production |
     |---|---|---|
     | Redirect URI | `http://localhost:5173/api/sign-in/callback` | `https://langchain-quiz.com/api/sign-in/callback` |
     | Initiate login URI | `http://localhost:5173/api/sign-in` | `https://langchain-quiz.com/api/sign-in` |
     | Sign-out URI | `http://localhost:5173/` | `https://langchain-quiz.com/` |

   - *Authentication*: Magic Auth and GitHub on, Email + Password and all others off.
   - Copy the API key and the client ID into `backend/.env`.
4. **Owner, in Production:**
   - the addresses for production, and the same ways to sign in. GitHub needs an OAuth app first (github.com, *Settings*, *Developer settings*), with the site's name, `https://langchain-quiz.com`, and the callback address that WorkOS shows. Its secret goes straight from one browser tab to the other.
   - *Applications*, *Sessions*: 365 days, and 60 days of inactivity. The access token stays at 5 minutes.
   - *Branding*: the display name "Unofficial LangChain Certification Practice Quiz", the titles, `frontend/src/app/icon.png` as the favicon, the Enter key as the logo icon, the fields for the first and last name switched off (*Page settings*), because we don't need them, and these colors:

     | | Light | Dark |
     |---|---|---|
     | Page background | `#ffffff` | `#141414` |
     | Button background | `#1a1a1a` | `#e8e8e8` |
     | Button text | `#ffffff` | `#141414` |
     | Links | `#0550ae` | `#6cb2ff` |

5. **Owner, in their own terminal:** store the four values. For the key and the client ID, paste the command first, then copy the value in the browser, and only then press Enter. Copying the command would replace the value. The `=` after `--value` is needed: a password can start with a dash. Production shows a new key only once:
   ```bash
   put() { aws ssm put-parameter --profile langchain-quiz --type "$1" --name "/langchain-quiz/production/$2" --value="$3"; }
   put SecureString WORKOS_API_KEY "$(pbpaste)"
   put String WORKOS_CLIENT_ID "$(pbpaste)"
   put String WORKOS_REDIRECT_URI https://langchain-quiz.com/api/sign-in/callback
   put SecureString WORKOS_COOKIE_PASSWORD "$(openssl rand -base64 32 | tr '+/' '-_')"
   ```
   Then list them, without their values, and ask WorkOS whether it accepts the stored key (`200`):
   ```bash
   aws ssm get-parameters-by-path --profile langchain-quiz --path /langchain-quiz/production --query 'Parameters[].[Name,Type]' --output table
   curl -s -o /dev/null -w "%{http_code}\n" "https://api.workos.com/user_management/users?limit=1" -H "Authorization: Bearer $(aws ssm get-parameter --profile langchain-quiz --name /langchain-quiz/production/WORKOS_API_KEY --with-decryption --query Parameter.Value --output text)"
   ```
6. **Owner, with an address from the agent:** open WorkOS's sign-in page for each environment, and sign in with a code and with GitHub. The agent builds the address from the client ID, which the owner may paste: `https://api.workos.com/user_management/authorize?client_id=…&redirect_uri=…&response_type=code&provider=authkit`. In development, the browser can't open the page it ends on, because nothing runs there. Only its address counts.
7. **Agent:** correct `disclaimer.md` (the title says "unofficial", not the app's name), and add WorkOS to "Made outside Terraform" in `infra/README.md`: the account, the GitHub OAuth app and the four parameters.

## Out of scope
- Any code of the app (6B, 6C, 6D)
- The link to our words about personal data on the sign-in page (6K)
- Google, and a sign-in domain of our own

## Done when
- The list of step 5 has four new names. `WORKOS_API_KEY` and `WORKOS_COOKIE_PASSWORD` are of the type `SecureString`.
- In both environments, both ways of signing in end at the callback's address, with a `code` in it. WorkOS lists the owner as a user.
- In Production, the sign-in page says "Unofficial" in its title, in light and dark and at 320 px. So does the email with the code.
- Radar is off, and WorkOS's billing page expects $0.
- `git grep -nE "sk_(test|live)_[A-Za-z0-9]" | grep -v sk_test_default` finds nothing, and `make check` passes. The one left out is the emulator's, which is public.

## Outcome
- **Done on December 29, 2026.** In both environments the owner signed in with a code by email and with GitHub, and is one user in each. WorkOS accepts the key that is stored for production. Radar is off, and the bill is $0.
- **No payment card,** although WorkOS's guide asks for one.
- **A logo after all.** The plan had none, and the owner missed it on GitHub's page. It's the tab icon, 480 pixels wide.
- **With GitHub, a new visitor gets straight in** after one code by email. With an email address, they have to click "Sign up" first. The page for signing up turns away an address that WorkOS knows, and no setting joins the two pages. So our link stays on the page for signing in.
- **Only a person can try the real page.** It ignores "Continue with email" in an automated browser.
- **On the way,** the site's name got its capitals everywhere outside the archive.
