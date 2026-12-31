# Attempt history

Users never have to sign in. If they do, their history is in their account.

| | Not signed in | Signed in |
|---|---|---|
| Where history is kept | This browser only | The user's account, on the server |
| Survives clearing browser data | No | Yes |
| Available on other devices | No | Yes |
| An unfinished quiz can be continued on another device | No | Yes |

- **"Your history" on the start page leads to it,** once there is a finished quiz, or one that could move into the account. It lists every finished one, the newest first: what it was about, its score, and when it was finished.
- **A quiz is always named after the topics that hold its questions,** as in "Exam: MCP, Tools", and never after their module. Otherwise, an exam of the only topic in a module would have a name like "Exam: Running the Agent". An exam of every topic is "Exam: all topics". Only practice quizzes from before task 5AK can still have a module's name.
- **Each quiz in the list leads to its results,** as they were right after it: the questions have the wording from back then, and their choices the same order.
- **"Clear history" deletes all of it,** after asking. That includes the list of missed questions, the progress, what the exams have won, and the results of the last quiz. If there was an exam, the question before it says that the stars go, too. An unfinished quiz stays. Signed in, it clears the history in the account, so on every device, and the question says that, too. If the server can't do it, nothing is deleted, and the page says so.
- **The best score of the minigame isn't part of it.** The browser keeps it in `localStorage`, like the theme. "Clear history" leaves it alone, and it doesn't move into an account.
- **The page says where the history is kept:** in the account, with its email address, or in this browser only. Then it adds that Safari deletes it after about a week without a visit, and has a link to sign in, "to keep it in an account". Safari does that to every site's data.
- Each attempt records:
  - when it started and finished
  - the mode, and for Practice Mode the quiz settings (topics, tags, whether only missed questions, order and length)
  - every question shown, by its revision, the order of its choices, and the answer or answers chosen
  - whether each answer was right
  - The final score isn't stored: it follows from the answers.
- The list of missed questions isn't stored; it is worked out from history (see [quiz-modes.md](quiz-modes.md)). Neither are the gold stars and passes of Exam Mode ([quiz-modes.md](quiz-modes.md#gold-stars-and-passes)), so exams from before there were any count too.
- **Nobody loses their progress by making an account.** The app offers to move the quizzes in their browser into it: see [below](#from-the-browser-into-an-account).
- The server grades saved attempts itself, using the answers the user chose. It does not trust a right or wrong result sent by the browser.
- History stays accurate when questions change later. Each attempt is linked to the exact version (revision) of each question the user saw.

## On another device
A signed-in user can start a quiz on their phone, and go on with it on their laptop. The owner chose this way in December 2026:

- **Each answer is saved to the account as soon as it's given,** in the background. The quiz still runs in the browser, so nobody waits for the server.
- **Opening the site on another device brings the unfinished quiz there,** e.g. as "Continue practice quiz (101 of 194)". It goes on at the first question without an answer. The start page offers one for each mode, as in a browser: the one that was started last.
- **The first answer to a question counts.** A page that is still open on the other device can't know about it, and may show a question that has an answer. A second answer changes nothing. The page says "An answer was already submitted for question 100 on another device.", and goes on at the first question without one, or with the results if there is none. Two tabs of a browser work like this too ([quiz-modes.md](quiz-modes.md#both-modes)).
- **A new quiz replaces an unfinished one of its mode only where the visitor said so.** Starting it asks first, as in a browser, and then deletes the older one from the account. A page that still has the older one open goes on with the new one after the next answer, and says so. But if two devices each start a quiz without knowing of the other, the account keeps both. The later one is offered first, and then the other.
- **No answer is ever lost by itself.** Without an answer in this browser, the page asks nothing before it deletes a quiz. So the account deletes it only if it has no answer from another device either. Whoever goes on with a quiz that was deleted elsewhere has all of it saved again. And a finished quiz always stays in the history.
- **What the visitor is doing right now counts more than a load.** It never takes away a quiz that they have just started, or in which they have just given an answer. The results stay on the screen too.
- **The page asks the server only when the site is opened and when an answer is given.** If the reply to an answer shows that another device was faster, the page loads the account's quizzes once more. It never asks again and again whether something has changed, and it keeps no connection open. The owner wants neither, because both cost money all the time.
- **Answers that can't be sent wait in the browser,** e.g. while it's offline. They go along with the next one, or when the site is opened again, and fill only the places that are still empty.
- **It costs nothing while the site is small.** Later, it's at most about $20 a month more than saving only finished quizzes: see "Database hours" in [architecture.md](architecture.md#hosting).

## From the browser into an account
When somebody signs in and this browser has quizzes from before, the start page asks whether to move them into the account. The gold stars, the progress and the missed questions come along, because they follow from the quizzes. So do the unfinished ones.

- **Nothing moves without a "Yes",** because somebody else may have taken these quizzes.
- **After a "No", this account is never asked again.** Instead, as long as there's something to move, the history page says how many quizzes are only in this browser, with a button that moves them. For as long, the start page has the link to the history, even if the account is still empty. Only a "No" is remembered. So after a "Yes", quizzes that somebody takes later without signing in are asked about too.
- **One moves after the other, the oldest first, and each leaves the browser as soon as the account has it.** So nothing is lost if the tab is closed or the network fails in between. Then the page says that it didn't work, and the rest can still move. A "No" in the middle keeps the rest here.
- **If the server refuses one, it stays in the browser,** and the others still move. If the account gets full, the rest stays too, and the page says why.
- **If the account has an unfinished quiz of the same mode, it keeps both.** The start page offers the later one first.

## In an account
Who the user is comes from the session ([sign-in.md](sign-in.md)).

**On the server** there are two tables. `attempts` has a row for each quiz, finished or not: WorkOS's ID of the user, the quiz's own ID (together they are unique), and the rest of the attempt format below. `attempt_answers` has a row for each question from the start of the quiz: its place, its revision and the order of its choices. What was selected, and whether it was right, are empty until there's an answer.

| Address | What it does |
|---|---|
| `POST /api/attempts` | Saves a whole quiz: a new one, one that was started offline, or one from the browser's history. 409 if the account has it with other questions, 413 if the account is full |
| `POST /api/attempts/{id}/answers` | Takes all answers so far. 404 if the account doesn't have the quiz |
| `GET /api/attempts` | Every quiz of the account with its answers, finished or not, the newest first |
| `DELETE /api/attempts` | Deletes the finished ones ("Clear history") |
| `DELETE /api/attempts/{id}` | Deletes an unfinished one (✕ on the start page, or a new quiz in its place). A finished one stays. With `?if_unanswered=true`, so does one with an answer |
| `GET /api/question-revisions?id=1&id=2` | Questions as they once were, for the results of older quizzes. At most 100 at once, and an unknown one is left out. It's public, like the question bank |

- **Both `POST`s fill only the places that are still empty,** one request after the other for the same quiz, and give back every answer that the account has. So sending something twice changes nothing.
- **A quiz is finished as soon as every question has an answer.** The request with the last one also says when that was. If it doesn't, the quiz ends when the request arrives.
- **Answers have no gaps,** because a quiz goes through its questions in order. The server refuses a quiz with a gap, and one with a question or a revision that doesn't exist.
- **The list has every quiz with all its answers, without pages,** because the missed questions, the progress and the gold stars follow from them. For 100 quizzes of 50 questions that's 640 KB, or 60 KB compressed.
- **Nothing is deleted unless the visitor deletes it.**
- **An account holds up to 100,000 answers,** so that nobody fills the database with a single one. That's 2,000 quizzes of 50 questions, which count from their start. Their settings have a limit too, but only a script gets there. Once it's full, a new quiz stays in the browser, and the pages say: "Your account is full. Clear your history to save more quizzes." It's saved once there is room.

**In the browser** each account has a database of its own, with the same stores as the browser's own one. So two histories never mix, and the pages work offline with both. The question bank is only in the browser's own.
- **A step is saved there first,** together with a note of what the account doesn't have yet. Then it's sent. What can't be sent is sent again with the next step, or when the site is opened. Only something that the server refuses as wrong is given up (`quiz.refused` in [observability.md](observability.md)).
- **When the site is opened,** the page sends what is left. Then it loads the account's quizzes, and they replace the browser's copy, except for what has changed in the meantime.
- **Each request says whose quizzes it's about,** in the header `X-User-Id`. If somebody else has signed in since, in another tab, the server answers 401, and what was to be sent waits for the next sign-in. So the quizzes of two people never mix.
- **On a new device, the history and the progress wait for the first load,** instead of saying that there's nothing. If it fails, they say so, with a button to try again. The start page doesn't wait. It says "Loading your quizzes…" where an unfinished one will be, if that takes more than half a second.
- **Questions that the bank no longer has in the same wording** come from `GET /api/question-revisions`, and then stay in the browser.

## The progress
"Your progress", next to "Your history" on the start page, shows how a visitor gets better from quiz to quiz (task 5AI), and with each question (5AJ).

- **What counts is how many questions they know.** A question is known if the most recent answer to it, in any finished quiz of either mode, was right. That's the opposite of a missed one ([quiz-modes.md](quiz-modes.md)). So every question is known, missed, or not asked yet. The scores alone wouldn't show progress, because they jump up and down with the topics of each quiz.
- **There is one step for each quiz, and one before the first.** The visitor can go back to any of them. It shows the numbers right after that quiz, its score, and a link to its results.
- **The page can be about a single topic.** Then it has only the quizzes that asked something in it, with their scores in this topic alone.
- **Below that is every question, by topic,** with each answer that the visitor gave to it, and a link to the answer's quiz. The list is always about today, whichever step is chosen.
- **Each question is one of five kinds,** and the visitor can look at one of them alone:
  - "Improved" was wrong before, and right the last time. "Always right" was never wrong. These two are the known ones.
  - "Slipped back" was right before, and wrong the last time. "Never right yet" was always wrong. These two are the missed ones.
  - "Not asked yet"
- **Only the questions that are published now count,** also in the past. A retired one is left out, and a new one was "not asked yet" in every earlier step.
- **Nothing is stored for it.** It is worked out from the history and the question bank, both of which the browser has. So it also works offline.

## The attempt format

A finished quiz is kept in the browser in this format (task 5F), and the same JSON goes to an account and back. The types are in `frontend/src/shared/attempts/attempt.ts`. The names are in snake_case, because this is the API's JSON.

```json
{
  "id": "5b0c1f2e-8d4a-4e7b-9a51-2f3c6d7e8a90",
  "mode": "practice",
  "settings": { "topics": [["Course A", "Module 1", "MCP"]], "tags": ["mcp"], "only": "missed", "order": "shuffled", "length": 10 },
  "bank_version": "3f9a1c",
  "started_at": "2026-12-16T21:43:42.000Z",
  "finished_at": "2026-12-16T21:50:07.000Z",
  "answers": [
    { "question_id": "sky-color", "revision_id": 12, "choice_order": [2, 1, 0, 3], "selected": [1], "correct": true },
    { "question_id": "even-numbers", "revision_id": 15, "choice_order": [0, 3, 2, 1], "selected": [0, 2], "correct": false }
  ]
}
```

- `id` is the quiz's random ID, so saving the same attempt twice changes nothing.
- `settings` is what the visitor chose. No `topics` means every topic. They are always topics without subtopics, but in practice quizzes from before task 5AK, one can stand for everything below it. An exam has only a choice of topics, and the rest is always as in this example without `tags` and `only`: shuffled, and without a `length`. After an exam of every topic, it has no `topics` either.
- `settings` is `null` in an exam from before visitors could choose its topics (task 5AK), which asked every question. Attempts from before the tag filter (task 5K) have no `tags`, and ones from before the retry (task 5I) have no `only`.
- Both times are in UTC. A quiz is finished when its last question gets an answer. Until task 6G, it was when the results were opened.
- `answers` are in the order they were asked, one per question. `selected` holds the ids of the chosen choices. `correct` is the browser's own grading, which the server ignores: it grades again.
- `choice_order` holds the ids of all the choices, in the order the quiz showed them. Attempts from before the history page (task 5G) don't have it. Their choices are in the bank's order, which mostly starts with the correct ones.
- **An unfinished quiz** has the same format on its way to the server and back: `finished_at` is `null`, and so are `selected` and `correct` of each open question.
- **The server sends each time exactly as the browser writes it,** with three decimals and a `Z`, because the browser compares them as text.
- About 25 KB for an exam of 194 questions.
- The app never throws attempts away: only the visitor can, all at once. So later fields are optional, and code that reads attempts allows for ones without them. If an old field must change, the stored attempts are converted in the database's upgrade.
- The questions aren't in the attempt. The browser keeps each question an attempt asked once, under its revision ID, in a store of its own (`revisions`), with its choices in the bank's order. The history can then show what the visitor saw, even after the question is edited or retired. On the server the revisions are already in the database.
