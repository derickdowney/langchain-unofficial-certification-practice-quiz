# Quiz modes

Every quiz runs in one of two modes. The user picks the mode before starting. Exam Mode comes first on the start page, but Practice Mode is the one that's chosen at first.

| | Exam Mode | Practice Mode |
|---|---|---|
| Questions | Every question of the chosen topics | Only questions that match the chosen topics and tags |
| Order | Shuffled | Shuffled, or grouped by topic |
| Length | All questions of those topics | All matching questions, or a set number |
| Right/wrong feedback, and why | At the end, in the results | After each answer, and again in the results |
| Results | Overall score, score per topic with what it has won, and the questions to review | Overall score, score per topic, and the questions to review |

## Exam Mode
- **It's something to work through, topic by topic.** Nobody has to answer hundreds of questions at once. Each topic is a level to win: see [below](#gold-stars-and-passes).
- **Pick the topics:** one or more, at any level, as in Practice Mode. All of their questions are asked, shuffled together. Ticking the course ticks everything in it. A checkbox of its own for that, "Nightmare Mode", did the same, so the owner removed it.
- **The topics stay out of the way,** like the options of Practice Mode. They are in one panel, "Exam topics", right below "Exam Mode". It is closed until the visitor opens it. Its line always says what is ticked, e.g. "none", "MCP", or "5 chosen".
- **An exam starts only with a topic.** Until one is ticked, the start page says "Choose a topic", and "Start quiz" can't be pressed.
- There are no other options, such as a limit or tags: an exam always tests whole topics.
- There is no way back to earlier questions.
- Like the real exam, it gives no right/wrong feedback along the way, and no explanations.
- **At the end, the results show what each topic has won.** "Back to the start" then leads to Exam Mode, where the same marks are next to the topics. Nothing is ticked there, and the panel is closed again. Any other visit starts with Practice Mode.

### Gold stars and passes
Each topic shows how well its best exam went:

| Score in the topic | It shows |
|---|---|
| 100% | a gold star |
| 90% to 99% | a green pass, `✓ 93%` |
| 80% to 89% | a yellow pass, `✓ 83%` |
| less than 80% | a failed attempt in red, `✗ 60%` |
| no exam yet | nothing |

- **An exam of several topics counts for each of them,** by its score in that topic alone. The score is rounded down, so a gold star always means that every answer was right.
- **The best exam counts,** so a worse one later takes nothing away. Practice quizzes don't count, because they show right and wrong as they go.
- **Every topic can win a gold star, also one with subtopics,** such as a module or a course. It has one as soon as each of its subtopics does, no matter in how many exams. Until then it shows nothing, because no single exam decides it.
- **At the right of "Exam topics" is how many have a gold star,** of everything in the list, e.g. "★ 6 of 13".
- **An exam counts for a topic only if it asked at least half of the questions that the topic has now.** Questions sometimes move to another topic. Without this rule, one right answer from an older exam could win their new topic a gold star. So a star stays when a topic gets a few more questions, and a new topic starts without one.
- **Nothing is locked, and nothing is chosen for the user.** They pick any topics, in any order.
- A mark is about this quiz only. Nothing says what it means for the real exam ([disclaimer.md](disclaimer.md)).

### The minigame
A gold star for every topic wins a small game, "Jump over the wrong answers".
- **"Minigame" is then the last row of "Exam topics".** It takes the place of an exam: ticking it unticks the topics, and ticking a topic unticks it. "Start quiz" plays it, and next to that is the best score. A new topic in the course hides the row until it has its star too.
- **The results say so once,** after the exam that won the last star: "Every topic has a gold star. There's now a minigame in Exam Mode, below the topics."
- **One press is all it takes:** the site's Enter key runs along a line, and red ✗ come towards it. Enter, Space, a click or a tap makes it jump, and each ✗ behind it is a point. Nothing moves before the first jump. After the end, the next press plays again, but only after a moment, so that a jump that came too late doesn't hide the score.
- **The whole game slowly speeds up,** the ✗ as well as the jumps and the gaps between the ✗. After half a minute, everything is twice as fast. That goes on until the player misses one, so no game lasts forever.
- **It isn't a quiz.** It isn't in the history, and an unfinished exam stays as it is. Its page, `/game`, isn't protected: whoever finds it may play.

## Practice Mode
- **Its topics are its own.** Each mode keeps its choice while the other one is picked.
- **The options stay out of the way.** The start page has them in one panel, "Practice options", right below "Practice Mode". It is closed until the visitor opens it.
- **The current choice is always shown,** open or closed, and also if nothing was changed. The owner wants it that way. The line of the panel sums up everything: "Practice options: no limit, shuffled, all tags, all topics". Inside, each section has its own part: "Limit: None", "Order: Shuffled", "Tags: All", and "Topics: All".
- **The sections are closed at first, and the visitor opens what they need.** Each topic with subtopics opens and closes too, and is open at first. "Collapse all" leaves only the lines of the sections, and "Expand all" opens everything. Only the choice to practice just the questions that were wrong is above the sections and always there.
- **Filter by topic:** pick one or more topics at any level, from a whole course down to a single subtopic.
- **Filter by tag:** pick one or more tags to get the questions that have at least one of them. With both filters set, a question must match both: one of the chosen topics and one of the chosen tags. Only tags that a published question uses are offered.
- **If no question matches,** the start page says so, and "Start quiz" can't be pressed.
- **Choose the order:**
  - *Shuffled*: all the matching questions are mixed together.
  - *By topic*: questions are grouped by topic, and topics appear in course order. Questions are shuffled within each topic.
- **Choose the length:** all matching questions, or a set number of them. A set number is picked at random from the matching questions, then put in the chosen order.
- After each answer, the user sees whether they were right and what the correct answer is. Each choice is marked by how the user did on it, so a correct choice that they missed is never green:
  - *picked, and correct*: green, with a check mark
  - *picked, but not correct*: red, with a cross
  - *correct, but not picked*: amber, with the words "Correct answer you missed"
  - *neither*: no mark
- **Then it can say why.** Each answered question has a line "Explanation". A click opens it: why the right answer is right, and "Learn more:" with links to the sources. It's closed again on the next question.
- **Back and forward:** every question has ← "Back" and → "Forward" at the bottom left.
  - *← opens the question before,* with its answer, to read it again. That changes nothing: an answer still can't be changed.
  - *→ goes to the next question,* from any question that has an answer, just like "Next question". After the last one come the results.
  - *The results still have ←,* and there it says which question it opens, e.g. "Back to question 10".
- **Retry:** "Only the ones I got wrong" asks only the questions that the user missed. Wrong answers in either mode count, so an Exam Mode run can be followed by a Practice Mode retry of just the misses. It's one more filter, so with a topic or a tag, a question must match that too.
  - A question counts as **missed** if the most recent answer the user gave to it, in any finished quiz, was wrong. Answering it right takes it off the list.
  - The option isn't there while nothing is missed.

## Both modes
- Answer choices are shuffled every time (except true/false), so users can't memorize where the right answer sits.
- **Answering:** in single choice and true/false questions, picking a choice submits it right away, in both modes. Multiple select has a "Submit" button. An answer can't be changed. On the keyboard, ↑ and ↓ only move between the choices, and Enter or Space picks one.
- A quiz in progress survives a page refresh or a closed tab. This matters most in an exam of every topic, with its hundreds of questions.
- **The same quiz can be open in two tabs, and the first answer to a question counts.** A tab that the visitor comes back to is up to date at once, and so is "Continue" on the start page. Only two windows next to each other don't notice each other. If a question already has an answer from the other one, a second answer changes nothing: the page goes on from where the quiz is, and says "An answer was already submitted for question 3 in another tab." It also says so if a new quiz was started there. Two devices with the same account follow the same rules, but a page learns of the other device only when it's opened or sends an answer ([history.md](history.md#on-another-device)).
- Each mode keeps its own unfinished quiz, so a short practice quiz doesn't throw away an exam of hundreds of questions. The start page offers to continue each one, and has an ✕ next to it that deletes it, after asking "Are you sure you want to delete this quiz?". Starting a new quiz replaces only the unfinished quiz of its own mode, and asks first if that one has answers.
- **The results are short at first:** the overall score and, after an exam, a table "Score per Topic" with the mark that each topic has won, in course order. The rest is in one panel below, "Review Results", closed until the visitor opens it:
  - *The topics are nested as in the course,* each with its score and its questions, and each opens and closes. At first all of them are open. After an exam, each has its mark here too. After a practice quiz, a topic with a wrong answer has a red score, and one without a green one. A topic with subtopics has the sum of their scores, and neither a mark nor a color: its gold star can take several exams, so only the start page shows it. One that holds the whole quiz isn't there if it has subtopics, because its score is the quiz's.
  - *"Collapse all" leaves only the topics with their scores.* "Expand all" brings the questions back.
  - *The questions are made to skim.* Each one shows its number, "Correct" or "Incorrect", and its text. It opens by itself, and then shows its choices with the user's answer and the correct one, with the marks described above. Below them is its explanation, again behind a line of its own.
  - *A checkbox leaves only the questions that were wrong,* in their topics. It isn't there if none was, because it would leave nothing to see.
- **Every question opens at its heading,** just below the banner, however far down the page the last one was left. So do the results.
- **On a phone, nobody has to scroll to go on.** "Submit", "Next question" and "See results" are always on the screen, at the same place at the bottom right. "Correct" or "Incorrect" is next to them.
- **After an answer, the page moves just far enough to show what is new:** the line "Explanation", and the choices that were marked. If not all of it fits, the choices matter more, and most of all the correct ones that the user missed. The question's text may leave the screen, because the user has just read it.
- **An older quiz gets the explanations too.** A quiz keeps its questions as they were when it started. But its explanations and sources are always the latest ones, unless the question itself has changed since.
- **Every question ends with a link, "Suggest a change to this question".** It's there before the answer too, and in the results and the history. It opens a form on GitHub that already has the question's text and its ID. The visitor has to say what is wrong or unclear, and to suggest something better. For that they need a GitHub account.
- **The ID in that form is required,** because it's what finds the question again. Some IDs give the answer away, also during an exam. The owner doesn't mind, because the quiz is only for practice.
- **The keyboard alone is enough to take a quiz or an exam, and the screen shows how.** Every control of a question has a key, and shows it (how it looks, and what has none: [design.md](design.md#the-keys)). There are only four kinds:
  - *A number picks the choice next to it.* In multiple select, it ticks or unticks it.
  - *Enter goes on:* it submits, and goes to the next question or the results.
  - *← and → go back and forward* in Practice Mode.
  - *E opens the explanation* of an answered question, and closes it. It's the only letter, because the choices can take up all nine numbers.
- **Every other page is for the mouse.** Tab, Enter and Space work there as on any site, but nothing has a key of its own. There are only three exceptions:
  - *Enter starts the quiz* on the start page. On a first visit, "I understand" has the focus before that, so Enter twice leads to the first question.
  - *← goes back to the last question* from the results of a practice quiz that has just ended.
  - *Enter jumps* in the minigame.
- **Enter never deletes.** When the page asks whether to delete a quiz or the history, Enter and Esc keep it.
- **Enter doesn't leave the results.** Pressed once too often after the last question, it would skip them.
- Space also goes on from an answered question, and jumps in the minigame. Nothing shows it, because one key for each control is enough.
- **A key that is held down counts once.** It doesn't scroll the page either, if it has a control there.
