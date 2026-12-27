# The question bank

[README.md](README.md) describes the format, what a finished question needs, and how to write an explanation.

- **`questions/langchain-academy.md` holds the owner's own notes,** next to the finished questions. Edit it only in a task of phase 8, or if the owner asks for it. It often has changes that aren't yours: leave them alone, and never commit them unless the owner has staged them.
- **It's far too long to read whole.** Find the topic with `grep -n '^#' content/questions/langchain-academy.md`, and read only that part.
- **Leave a question that has an `id` as it is,** unless the owner asks for that one. Changing its text gives it a new revision. Changing its `id` or the heading above it retires it, without an error.
- **After an edit, look at the numbers of `make import-questions`:** "revised" and "retired" must be 0, unless you meant them.
- **No question comes from the real exam,** or from anyone's memory of it. The site promises that to its visitors.
- **A push to `main` puts the questions on the live site.** Only finished ones are published.
