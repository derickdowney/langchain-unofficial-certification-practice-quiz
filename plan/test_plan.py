import subprocess
from pathlib import Path

import plan
import pytest

READY = """# {key}: A title

**Needs:** {needs}
**Status:** {status}

## Goal
Something.

## Steps
1. Do it.

## Done when
- It works.
"""


@pytest.fixture
def root(tmp_path: Path) -> Path:
    """A small repository: 1A is finished, 1B can start, and 1C waits for it."""
    for folder in ("plan/tasks", "plan/done", "backend/shared"):
        (tmp_path / folder).mkdir(parents=True)
    (tmp_path / "Makefile").write_text("check: ## Checks\ninfra-plan:\n")
    (tmp_path / "backend/shared/db.py").write_text("")
    (tmp_path / "plan/done/README.md").write_text("# Finished tasks\n")
    (tmp_path / "plan/done/1A-first.md").write_text("# 1A: The first\n")
    add_task(tmp_path, "1B", needs="1A")
    add_task(tmp_path, "1C", needs="1A, 1B")
    return tmp_path


def add_task(root: Path, key: str, needs: str = "nothing", status: str = "ready") -> Path:
    path = root / f"plan/tasks/{key}-a-title.md"
    path.write_text(READY.format(key=key, needs=needs, status=status))
    return path


def problems(root: Path, text: str, file: str = "CLAUDE.md") -> list[str]:
    (root / file).write_text(text)
    return plan.document_problems(root, file)


def test_list_says_what_can_start_and_what_waits(root: Path):
    add_task(root, "8A", needs="1B", status="outline, only when the owner asks")
    add_task(root, "5H", status="on hold. Nobody wants it")
    assert plan.show_all(root).splitlines() == [
        "Can start",
        "  1B   A title",
        "Waiting for another task",
        "  1C   A title <- 1B",
        "Only when the owner asks",
        "  8A   A title <- 1B",
        "On hold",
        "  5H   A title",
    ]


def test_tasks_are_in_the_order_of_their_keys(root: Path):
    for key in ("1AA", "1Z", "0B"):
        add_task(root, key)
    assert [task.key for task in plan.load(root / "plan/tasks")] == ["0B", "1B", "1C", "1Z", "1AA"]


def test_a_task_that_can_start_is_shown_whole(root: Path):
    text, code = plan.show_one(root, "1B")
    assert text.startswith("plan/tasks/1B-a-title.md\n\n# 1B: A title\n")
    assert text.endswith("- It works.\n")
    assert code == 0


@pytest.mark.parametrize(
    ("key", "message"),
    [
        ("1A", "1A is finished: plan/done/1A-first.md"),
        ("1C", "1C can't start yet. It needs 1B first (plan/tasks/1C-a-title.md)."),
        ("9Z", "There is no open task 9Z. `make tasks` lists them."),
    ],
)
def test_a_task_that_cannot_start_says_why(root: Path, key: str, message: str):
    assert plan.show_one(root, key) == (message, 1)


def test_without_a_key_it_is_the_first_task_that_can_start(root: Path):
    add_task(root, "0A", status="on hold")
    add_task(root, "0B", status="ready, only when the owner asks")
    assert plan.show_one(root, "")[0].startswith("plan/tasks/1B-a-title.md")


def test_a_task_on_request_or_on_hold_is_shown_when_named(root: Path):
    add_task(root, "0B", status="ready, only when the owner asks")
    assert plan.show_one(root, "0B")[1] == 0


def test_nothing_left_to_start(root: Path):
    for path in (root / "plan/tasks").iterdir():
        path.unlink()
    assert plan.show_one(root, "") == ("There is no open task. `make tasks` lists them.", 1)


def test_good_tasks_have_no_problems(root: Path):
    assert plan.check(root, []) == []


def test_an_outline_needs_only_a_goal(root: Path):
    path = add_task(root, "2A", status="outline")
    path.write_text(path.read_text().partition("## Steps")[0])
    assert plan.check(root, []) == []
    path.write_text(path.read_text().replace("outline", "ready"))
    assert plan.check(root, []) == [
        "2A-a-title.md: `## Steps` is missing",
        "2A-a-title.md: `## Done when` is missing",
    ]


def test_mistakes_in_a_task_are_named(root: Path):
    add_task(root, "2A", needs="7Q", status="soon")
    add_task(root, "2B", needs="2C")
    add_task(root, "2C", needs="2B")
    (root / "plan/tasks/1A-again.md").write_text(READY.format(key="1D", needs="-", status="ready"))
    assert plan.check(root, []) == [
        "two tasks have the key 1A",
        "1A-again.md: its first line must be `# 1A: <title>`",
        "2A-a-title.md: its **Status:** must start with ready, outline, on hold",
        "2A-a-title.md: it needs 7Q, which doesn't exist",
        "2B-a-title.md: it needs itself, through other tasks",
        "2C-a-title.md: it needs itself, through other tasks",
    ]


def test_a_document_has_a_limit(root: Path):
    limit = plan.LIMITS["CLAUDE.md"]
    assert problems(root, "x" * 4 * limit) == []
    assert problems(root, "x" * 4 * (limit + 1)) == [
        f"CLAUDE.md: {limit + 1} tokens, but its limit is {limit} (see LIMITS in plan/plan.py)"
    ]
    assert problems(root, "x" * 100_000, "notes.md") == []


def test_links_must_lead_somewhere(root: Path):
    text = """# The Quiz's rules
    [a](plan/done/README.md) [b](#the-quizs-rules) [c](https://example.com/x) [d](plan/done#x)
    [e](plan/gone.md) [f](plan/done/README.md#gone)
    """
    assert problems(root, text) == [
        "CLAUDE.md: the link plan/gone.md leads nowhere",
        "CLAUDE.md: the link plan/done/README.md#gone names a heading that isn't there",
    ]


def test_paths_must_exist_from_the_root_or_from_the_document(root: Path):
    text = "`shared/db.py` `backend/shared/` `shared/gone.py` `shared/<name>.py` `text/plain`"
    assert problems(root, text, "backend/CLAUDE.md") == [
        "backend/CLAUDE.md: `shared/gone.py` doesn't exist"
    ]


def test_what_git_ignores_may_be_missing(root: Path):
    subprocess.run(["git", "init", "-q", root], check=True)
    (root / ".gitignore").write_text("results/\n.env\n")
    text = "`backend/results/` `backend/.env` `backend/gone/`"
    assert problems(root, text) == ["CLAUDE.md: `backend/gone/` doesn't exist"]


def test_commands_must_exist(root: Path):
    text = "`make check` `make infra-plan` `make infra-…` `make gone` `make also-gone args=1`"
    assert problems(root, text) == [
        "CLAUDE.md: `make gone` doesn't exist",
        "CLAUDE.md: `make also-gone` doesn't exist",
    ]


def test_code_blocks_and_open_tasks_may_name_what_is_not_there_yet(root: Path):
    assert problems(root, "```\nmake gone\n`make gone` [x](gone.md)\n```\n") == []
    assert problems(root, "`backend/shared/new.py` `make new`", "plan/tasks/1B-a-title.md") == []


def test_the_archive_and_the_questions_are_not_checked():
    files = plan.documents(plan.ROOT)
    assert "CLAUDE.md" in files
    assert "content/README.md" in files
    assert not [file for file in files if file.startswith(("plan/done/", "content/questions/"))]
