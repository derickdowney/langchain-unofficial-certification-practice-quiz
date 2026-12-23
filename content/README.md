# Writing quiz content

**The questions aren't finished.** The owner is still working through the LangChain Academy course, and adds questions along the way. Phase 8 of the [plan](../plan/README.md) has the work that's left.

| File | What it holds |
|---|---|
| `questions/langchain-academy.md` | The owner's questions from the course. New ones are drafts until Claude finishes them |
| `tags.txt` | Every tag that questions may use |

There can be more `.md` files in `questions/`. They are read in the order of their names.

## Writing down a question

Write the question and its right answer under the heading of the topic. That's enough for a draft, and the app leaves drafts out.

```
# Example Course

## Module 1

### Simple Sums

Q: What does `print(2 + 2)` show?
A: `4`

Q: Which of these equal 10?
A: 5 + 5
A: 12 - 2
W: 3 + 3

Q: 2 + 3 and 3 + 2 give different results.
A: False

F: In Python, `//` rounds down.
```

- **`A:` is a right answer.** Write one for each right answer, or `A: True` or `A: False` for a true/false question.
- **`W:` is a wrong answer.** They are optional, because Claude adds them.
- **`E:` explains the right answer,** below the answers. It's optional too.
- **`F:` is a fact,** for when you don't want to think of the question. Claude writes it.
- **Leave an empty line between questions,** but not between the answers of one question.
- **A text can have several lines.** It goes on until the next line that starts with one of these letters and a colon.
- **Put code and sample files in a code block,** between two lines of ```` ``` ````. Otherwise a line such as `# Install` counts as a heading, and `type: general` as one of the lines under "Finished questions" below.

**The headings are the course outline,** and no other list needs updating: `#` for the course, `##` for the module, `###` for the topic and `####` for a subtopic. Leave an empty line above each one. Once a subtopic has finished questions, the topic above it can't have any of its own.

## Checking and importing

Run these from the root of the repository.

`make check-content` counts the drafts in each topic and points out likely slips, such as a missing `Q:` or a question without an answer. Those are only hints. These are errors, which `make check` and CI stop at:
- a mistake in a finished question
- a code block that never ends, or a heading in an unexpected place, because the questions below it would read differently

Each message starts with the file and the line number.

`make import-questions` loads the finished questions into your local database. It checks the files first, and saves nothing if there is an error.

**To put a change on the live site, push it to `main`.** Once CI passes, its deploy imports the files into production, and the site has the change on the next reload. No new version of the app is needed. Removing a finished question from the files retires it on the live site too. To undo a change, revert its commit and push that.

## Finished questions

Claude finishes the drafts, and the owner reviews the result. A finished question has all its answers, its explanation, and these lines below them:

```
Q: What does `print(2 + 2)` show?
A: `4`
W: `22`
W: `2 + 2`
W: It raises an error
E: `print` shows the *result* of `2 + 2`, and not the text between its parentheses.
id: sums-print-result
section: build
tags: arithmetic, python
source: [Python: introduction](https://docs.python.org/3/tutorial/introduction.html)
source: [Python: print](https://docs.python.org/3/library/functions.html#print)
```

| Line | Rule |
|---|---|
| `id` | Lowercase letters, numbers and single hyphens, at most 80 characters. No other question has the same one |
| `type` | Only for "select all that apply": `type: multiple_select`. Every other question does without |
| `section` | The exam section: `build`, `test`, `deploy` or `monitor` |
| `tags` | Optional. Tags from `tags.txt`, with commas between them |
| `source` | Where the right answer was checked: `[the page's title](https://…)`. At least one, each on a line of its own |

- **Number of answers:** 4, and one of them is right. "Select all that apply" has 4 to 9, with at least one right and one wrong, because the keys 1 to 9 pick them. True/false has only its `A:` line.
- **The order of the answers doesn't matter,** because the app shuffles them. No two can have the same text.
- **The explanation and the sources are for visitors.** The app shows them behind a line "Explanation", below a question that was answered in Practice Mode, and in the results of both modes. The explanation, `E:`, is optional until every question has one.
- **An `id` protects a question.** Claude only finishes drafts, and leaves every question with an `id` exactly as it is, however often the file changes. To have one written again, ask for it by its `id`.
- **An `id` is permanent,** because saved quiz results refer to it.
- **You can edit a finished question yourself.** The next import saves a new revision of that question, and of no other.
- **Deleting a finished question retires it.** New quizzes leave it out, and old results keep it.

Questions, answers and explanations are Markdown. Name the language of each code block, as in ` ```python `, so that it's shown in color. These languages have colors: `python` (or `py`), `bash` (`sh`, `zsh`), `json`, `yaml` (`yml`), `ini` (`toml`) and `markdown` (`md`). To show a code block inside another one, start and end the outer one with four backticks.

## Explanations

An explanation is for visitors who got the question wrong and have never used LangChain. It may be the only one they read.

- **Explain each term in passing,** as in "the *runtime*, the server that runs it".
- **Say why the right answer is right.** Then say what the wrong answers that people fall for really are. Not every one of them needs a sentence.
- **Keep it short:** 1 to 3 sentences, and at most 40 words.
- **Name an answer by what it says,** never as "the second one", because the app shuffles them.
- **Say only what the sources say,** in your own words. If none of the question's sources says it, add the page that does.

The app shows the sources right below it, as "Learn more". Put the most useful page first. Its title is the product and what the page is about, such as "Managed Agents: tools", and it's the same in every question.

## Tags

Tags name the concepts a question touches besides its topic. For example, a question under Human in the Loop that also involves MCP could have the tag `mcp`. People can then find it by that concept too.

`tags.txt` has one tag per line: lowercase letters, numbers and single hyphens, at most 40 characters. Whatever follows a `#` is a comment. Before adding a tag, check that the list doesn't already have one for the same idea. With both `mcp` and `mcp-servers`, people searching by one would miss questions that have the other.

## Writing hard questions

Task 8C adds this section: how to write questions that are hard and fair.
