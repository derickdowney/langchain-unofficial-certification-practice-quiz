"""Shows the open tasks, and checks that the documents stay small and true.

make tasks             every open task, and which of them can start
make task key=5AJ      one task, to start on. Without a key, the first one that can start
make check-docs        fails if a document is too long, or names a file or a command that is gone

A task is a file, `<KEY>-<slug>.md`: in `tasks/` while it's open, and in `done/` once it's finished.
"""

import re
import subprocess
import sys
from dataclasses import dataclass
from fnmatch import fnmatch
from functools import cached_property
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# The most tokens a document may have, at about 4 characters each. Agents read it before they start,
# so shorten a file that reaches its limit, or move a part to where fewer tasks need it.
LIMITS = {
    "CLAUDE.md": 1_000,
    "*/CLAUDE.md": 1_500,
    ".claude/skills/*.md": 1_000,
    "plan/README.md": 1_000,
    "plan/TEMPLATE.md": 1_000,
    "plan/spec/*.md": 4_000,
    "plan/tasks/*.md": 2_500,
}
STATUSES = ("ready", "outline", "on hold")
ON_REQUEST = "only when the owner asks"
GROUPS = ("Can start", "Waiting for another task", "Only when the owner asks", "On hold")

FIELD = re.compile(r"^\*\*(\w+):\*\* (.+)$", re.MULTILINE)
KEY = re.compile(r"\b\d[A-Z]{1,2}\b")
LINK = re.compile(r"(?<!!)\[[^\]]+\]\(([^)\s]+)\)")
CODE_BLOCK = re.compile(r"^(```+).*?^\1", re.MULTILINE | re.DOTALL)
# A path in backticks, without the placeholders that stand for many files.
PATH = re.compile(r"`([\w.@-]+/[\w./@-]*)`")
MAKE = re.compile(r"`make ([\w-]+)(?=[` ])")


@dataclass(frozen=True)
class Task:
    path: Path
    text: str

    @property
    def key(self) -> str:
        return self.path.name.partition("-")[0]

    @cached_property
    def heading(self) -> tuple[str, str]:
        """The key and the title in the first line."""
        key, _, title = self.text.partition("\n")[0].removeprefix("# ").partition(": ")
        return key, title

    @cached_property
    def fields(self) -> dict[str, str]:
        return dict(FIELD.findall(self.text.partition("\n## ")[0]))

    @property
    def needs(self) -> list[str]:
        return KEY.findall(self.fields.get("Needs", ""))

    @property
    def status(self) -> str:
        return self.fields.get("Status", "")

    @property
    def order(self) -> tuple[str, int, str]:
        """By phase, and after Z comes AA."""
        return self.key[0], len(self.key), self.key


def load(folder: Path) -> list[Task]:
    files = [path for path in folder.glob("*.md") if path.name != "README.md"]
    return sorted((Task(path, path.read_text()) for path in files), key=lambda task: task.order)


def missing(task: Task, done: set[str]) -> list[str]:
    return [key for key in task.needs if key not in done]


def can_start(task: Task, done: set[str]) -> bool:
    held = task.status.startswith("on hold") or ON_REQUEST in task.status
    return not held and not missing(task, done)


def show_all(root: Path) -> str:
    done = {task.key for task in load(root / "plan/done")}
    groups: dict[str, list[str]] = {name: [] for name in GROUPS}
    for task in load(root / "plan/tasks"):
        line = f"  {task.key:<4} {task.heading[1]}"
        if waits_for := missing(task, done):
            line += f" <- {', '.join(waits_for)}"
        ready, waiting, on_request, on_hold = GROUPS
        if task.status.startswith("on hold"):
            group = on_hold
        elif ON_REQUEST in task.status:
            group = on_request
        else:
            group = waiting if waits_for else ready
        groups[group].append(line)
    return "\n".join("\n".join([name, *lines]) for name, lines in groups.items() if lines)


def show_one(root: Path, key: str) -> tuple[str, int]:
    """What to print for a task, and the exit code: 1 if nobody can start on it now."""
    finished = {task.key: task for task in load(root / "plan/done")}
    tasks = {task.key: task for task in load(root / "plan/tasks")}
    if key in finished:
        return f"{key} is finished: {finished[key].path.relative_to(root)}", 1
    if not key:
        key = next((key for key, task in tasks.items() if can_start(task, set(finished))), "")
    if key not in tasks:
        return f"There is no open task {key}".strip() + ". `make tasks` lists them.", 1
    task = tasks[key]
    path = task.path.relative_to(root)
    if waits_for := missing(task, set(finished)):
        return f"{key} can't start yet. It needs {', '.join(waits_for)} first ({path}).", 1
    return f"{path}\n\n{task.text}", 0


def task_problems(tasks: list[Task], finished: list[Task]) -> list[str]:
    keys = [task.key for task in [*finished, *tasks]]
    twice = sorted({key for key in keys if keys.count(key) > 1})
    problems = [f"two tasks have the key {key}" for key in twice]
    needs = {task.key: task.needs for task in tasks}
    for task in tasks:
        name = task.path.name
        if task.heading[0] != task.key or not task.heading[1]:
            problems.append(f"{name}: its first line must be `# {task.key}: <title>`")
        if not task.status.startswith(STATUSES):
            problems.append(f"{name}: its **Status:** must start with {', '.join(STATUSES)}")
        unknown = [key for key in task.needs if key not in keys]
        problems += [f"{name}: it needs {key}, which doesn't exist" for key in unknown]
        if task.key in reachable(task.key, needs):
            problems.append(f"{name}: it needs itself, through other tasks")
        for part in ["Goal", "Steps", "Done when"] if task.status.startswith("ready") else ["Goal"]:
            if f"\n## {part}\n" not in task.text:
                problems.append(f"{name}: `## {part}` is missing")
    return problems


def reachable(key: str, needs: dict[str, list[str]]) -> set[str]:
    found: set[str] = set()
    waiting = list(needs.get(key, []))
    while waiting:
        if (other := waiting.pop()) not in found:
            found.add(other)
            waiting += needs.get(other, [])
    return found


def document_problems(root: Path, file: str) -> list[str]:
    path = root / file
    text = path.read_text()
    problems: list[str] = []
    tokens = len(text) // 4
    limit = next((LIMITS[pattern] for pattern in LIMITS if fnmatch(file, pattern)), tokens)
    if tokens > limit:
        problems.append(f"{tokens} tokens, but its limit is {limit} (see LIMITS in plan/plan.py)")
    prose = CODE_BLOCK.sub("", text)
    for link in LINK.findall(prose):
        if "://" in link or link.startswith("mailto:"):
            continue
        target, _, anchor = link.partition("#")
        goal = (path.parent / target).resolve() if target else path
        if not goal.exists():
            problems.append(f"the link {link} leads nowhere")
        elif anchor and goal.suffix == ".md" and anchor not in anchors(goal.read_text()):
            problems.append(f"the link {link} names a heading that isn't there")
    # An open task may name what it will create.
    if not file.startswith("plan/tasks/"):
        for name in PATH.findall(prose):
            # Written from the root, or from the folder that the document is about.
            bases = [base for base in (root, path.parent) if (base / name.split("/")[0]).is_dir()]
            # A folder keeps its slash: if it isn't there, only that tells git that it's one.
            places = [f"{base}/{name}" for base in bases]
            if places and not any(Path(p).exists() or is_ignored(root, p) for p in places):
                problems.append(f"`{name}` doesn't exist")
        targets = re.findall(r"^([\w-]+):", (root / "Makefile").read_text(), re.MULTILINE)
        problems += [
            f"`make {name}` doesn't exist" for name in MAKE.findall(prose) if name not in targets
        ]
    return [f"{file}: {problem}" for problem in problems]


def is_ignored(root: Path, path: str) -> bool:
    """Whether git ignores it, like `backend/.env`. Such a file isn't there on every machine."""
    return subprocess.run(["git", "check-ignore", "-q", path], cwd=root).returncode == 0


def anchors(text: str) -> set[str]:
    """The headings, as GitHub names them in links."""
    headings = re.findall(r"^#+ +(.+?) *$", CODE_BLOCK.sub("", text), re.MULTILINE)
    return {re.sub(r"[^\w\- ]", "", heading.lower()).replace(" ", "-") for heading in headings}


def documents(root: Path) -> list[str]:
    """Every document that must be true today: not the archive, and not the questions."""
    listed = subprocess.run(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard", "*.md"],
        cwd=root,
        capture_output=True,
        text=True,
        check=True,
    ).stdout.splitlines()
    left_out = ("plan/done/", "content/questions/", "frontend/e2e/content/")
    return [file for file in listed if not file.startswith(left_out) and (root / file).exists()]


def check(root: Path, files: list[str]) -> list[str]:
    problems = task_problems(load(root / "plan/tasks"), load(root / "plan/done"))
    return problems + [problem for file in files for problem in document_problems(root, file)]


def main(command: str, key: str = "") -> int:
    if command == "tasks":
        print(show_all(ROOT))
        return 0
    if command == "task":
        text, code = show_one(ROOT, key.upper())
        print(text)
        return code
    files = documents(ROOT)
    problems = check(ROOT, files)
    print("\n".join(problems) or f"{len(files)} documents and all open tasks are fine.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:]))
