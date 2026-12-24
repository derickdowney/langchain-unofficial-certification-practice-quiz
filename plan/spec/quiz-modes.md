# Quiz modes

Every quiz runs in one of two modes. The user picks the mode before starting. Exam Mode comes first on the start page, but Practice Mode is the one that's chosen at first.

| | Exam Mode | Practice Mode |
|---|---|---|
| Questions | Every question of the chosen topics, or of all topics in Nightmare Mode | Only questions that match the chosen topics and tags |
| Order | Shuffled | Shuffled, or grouped by topic |
| Length | All questions of those topics | All matching questions, or a set number |
| Right/wrong feedback, and why | At the end, in the results | After each answer, and again in the results |
| Results | Overall score, score per topic with what it has won, and the questions to review | Overall score, score per topic, and the questions to review |

## Exam Mode
- **It's something to work through, topic by topic.** Nobody has to answer hundreds of questions at once. Each topic is a level to win: see [below](#gold-stars-and-passes).
- **Pick the topics:** one or more, at any level, as in Practice Mode. They are always in view, because they are what an exam is about. All of their questions are asked, shuffled together.
- **"Nightmare Mode" ticks every topic:** hundreds of questions, and no word about right or wrong until the end. It's below the topics, always there, and ticked whenever all of them are.
- **An exam starts only with a topic.** Until one is ticked, the start page says "Choose a topic", and "Start quiz" can't be pressed.
- There are no other options, such as a limit or tags: an exam always tests whole topics.
- There is no way back to earlier questions.
- Like the real exam, it gives no right/wrong feedback along the way, and no explanations.
- **At the end, the results show what each topic has won.** "Back to the start" then leads to Exam Mode, where the same marks are next to the topics. Nothing is ticked there, and Tab goes to the first topic, so the next exam is a few keys away. Any other visit starts with Practice Mode.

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
- **Only topics with questions have a mark,** not the modules and courses above them. At the right of "Exam topics" is how many have a gold star, e.g. "★ 2 of 9".
- **Nightmare Mode has a mark of its own,** for its score as a whole. Only exams of every topic count for it.
- **An exam counts for a topic only if it asked at least half of the questions that the topic has now.** Questions sometimes move to another topic. Without this rule, one right answer from an older exam could win their new topic a gold star. So a star stays when a topic gets a few more questions, and a new topic starts without one.
- **Nothing is locked, and nothing is chosen for the user.** They pick any topics, in any order.
- A mark is about this quiz only. Nothing says what it means for the real exam ([disclaimer.md](disclaimer.md)).

### The minigame
A gold star for every topic wins a small game, "Jump over the wrong answers".
- **"Minigame" is then the last row of Exam Mode,** below "Nightmare Mode". It takes the place of an exam: ticking it unticks the topics, and ticking a topic unticks it. "Start quiz" plays it, and next to that is the best score. A new topic in the course hides the row until it has its star too.
- **The results say so once,** after the exam that won the last star: "Every topic has a gold star. There's now a minigame at the bottom of Exam Mode."
- **One press is all it takes:** the site's Enter key runs along a line, and red ✗ come towards it. Enter, Space, a click or a tap makes it jump, and each ✗ behind it is a point. Nothing moves before the first jump. After the end, the next press plays again, but only after a moment, so that a jump that came too late doesn't hide the score.
- **The whole game slowly speeds up,** the ✗ as well as the jumps and the gaps between the ✗. After half a minute, everything is twice as fast. That goes on until the player misses one, so no game lasts forever.
- **It isn't a quiz.** It isn't in the history, and an unfinished exam stays as it is. Its page, `/game`, isn't protected: whoever finds it may play.

## Practice Mode
- **Its topics are its own.** Each mode keeps its choice while the other one is picked.
- **The options stay out of the way.** The start page has them in one panel, "Practice options", right below "Practice Mode". It is closed until the visitor opens it. While it's closed, its line also says what they have changed, e.g. "MCP, at most 20 questions".
- **Inside it, the sections "Limit", "Order", "Tags" and "Topics" are closed at first, and the visitor opens what they need.** Each topic with subtopics opens and closes too, and is open at first. A closed section says what is chosen in it, e.g. "Tags: 2 chosen". "Collapse all" leaves only the lines of the sections, and "Expand all" opens everything. Only the choice to practice just the questions that were wrong is above the sections and always there.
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
- **Looking back:** ← at the bottom left opens the question before, with its answer, to read it again. → then leads forward, but no further than the current question. The arrows are there on every question and on the results. Looking back changes nothing: an answer still can't be changed.
- **Retry:** "Only the ones I got wrong" asks only the questions that the user missed. Wrong answers in either mode count, so an Exam Mode run can be followed by a Practice Mode retry of just the misses. It's one more filter, so with a topic or a tag, a question must match that too.
  - A question counts as **missed** if the most recent answer the user gave to it, in any finished quiz, was wrong. Answering it right takes it off the list.
  - The option isn't there while nothing is missed.

## Both modes
- Answer choices are shuffled every time (except true/false), so users can't memorize where the right answer sits.
- **Answering:** in single choice and true/false questions, picking a choice submits it right away, in both modes. Multiple select has a "Submit" button. An answer can't be changed. On the keyboard, ↑ and ↓ only move between the choices, and Enter or Space picks one.
- A quiz in progress survives a page refresh or a closed tab. This matters most in Nightmare Mode, with its hundreds of questions.
- Each mode keeps its own unfinished quiz, so a short practice quiz doesn't throw away an exam of hundreds of questions. The start page offers to continue each one, and has an ✕ next to it that deletes it, after asking "Are you sure you want to delete this quiz?". Starting a new quiz replaces only the unfinished quiz of its own mode, and asks first if that one has answers.
- **The results are short at first:** the overall score and, after an exam, a table "Score per Topic" with the mark that each topic has won, in course order. The rest is in one panel below, "Review Results", closed until the visitor opens it:
  - *The topics are nested as in the course,* each with its score and its questions, and each opens and closes. At first all of them are open. After an exam, each has its mark here too. After a practice quiz, a topic with a wrong answer has a red score, and one without a green one. A topic with subtopics has the sum of their scores, and neither a mark nor a color. One that holds the whole quiz isn't there if it has subtopics, because its score is the quiz's.
  - *"Collapse all" leaves only the topics with their scores.* "Expand all" brings the questions back.
  - *The questions are made to skim.* Each one shows its number, "Correct" or "Incorrect", and its text. It opens by itself, and then shows its choices with the user's answer and the correct one, with the marks described above. Below them is its explanation, again behind a line of its own.
  - *A checkbox leaves only the questions that were wrong,* in their topics. It isn't there if none was, because it would leave nothing to see.
- **Every question opens at its heading,** just below the banner, however far down the page the last one was left. So do the results.
- **On a phone, nobody has to scroll to go on.** "Submit", "Next question" and "See results" are always on the screen, at the same place at the bottom right. "Correct" or "Incorrect" is next to them.
- **After an answer, the page moves just far enough to show what is new:** the line "Explanation", and the choices that were marked. If not all of it fits, the choices matter more, and most of all the correct ones that the user missed. The question's text may leave the screen, because the user has just read it.
- **An older quiz gets the explanations too.** A quiz keeps its questions as they were when it started. But its explanations and sources are always the latest ones, unless the question itself has changed since.
- **The keyboard alone is enough, and the screen shows how.** Every control of the quiz has a key, and shows it (how it looks: [design.md](design.md)). There are only four kinds:
  - *A number chooses what it's next to.* On each screen they count from the top: on the start page the unfinished quizzes with their ✕, the modes, "Nightmare Mode" and "Minigame" in an exam, or "Practice options" and their "Collapse all" while they're open, "Your history" and "Your progress", in a question its choices, on the results the way back, "Review Results", "Collapse all" and the checkbox, in the history the way back and the newest seven quizzes, in the progress the way back and the chosen quiz, and in the minigame the way back. If all nine are taken, as with two unfinished quizzes and the options open, "Your progress" has none. In multiple select they tick or untick. One number is always the same: 9 clears the history.
  - *Enter goes on:* it accepts the disclaimer, starts the quiz, submits, and goes to the next question. So a first visit takes two keys to the first question. In the minigame, it jumps.
  - *← and → look back* in Practice Mode, and forward again. In the progress, they move the slider while it has the focus.
  - *E opens the explanation* of an answered question, and closes it. It's the only letter, because the choices can take up all nine numbers.
- **Enter never deletes.** On the start page, a number and then Enter is quickly pressed by mistake. So when the page asks whether to delete a quiz or the history, Enter and Esc keep it, and only 2 deletes it. No key deletes anything if it's pressed twice in the history, because 9 asks and 2 deletes.
- **Enter doesn't leave the results.** Pressed once too often after the last question, it would skip them. 1 goes back to the start.
- Space also goes on from an answered question, jumps in the minigame, and starts the quiz while the start page is short: with the topics of an exam or the practice options, it scrolls. Nothing shows it, because one key for each control is enough.
- **A key that is held down counts once.** It doesn't scroll the page either, if it has a control there.
