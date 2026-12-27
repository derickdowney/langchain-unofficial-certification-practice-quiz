"""Keeps the rules in CLAUDE.md, "How the code is organized", which no other tool checks."""

import ast
from pathlib import Path

BACKEND = Path(__file__).resolve().parent
ADAPTERS = ("cli.py", "db.py", "web.py")


def python_files(folder: str, tests: bool = True) -> list[Path]:
    files = [
        path
        for path in sorted((BACKEND / folder).rglob("*.py"))
        if tests or not path.name.startswith("test_")
    ]
    assert files, f"there are no Python files in {folder}/"
    return files


def imports(path: Path) -> set[str]:
    """What a file imports, e.g. `shared.result.Ok`. A relative import starts with its dots."""
    names: set[str] = set()
    for node in ast.walk(ast.parse(path.read_text())):
        if isinstance(node, ast.Import):
            names |= {alias.name for alias in node.names}
        elif isinstance(node, ast.ImportFrom):
            source = "." * node.level + (node.module or "")
            names |= {f"{source}.{alias.name}" for alias in node.names}
    return names


def check(rule: str, files: list[Path], *packages: str, own: str = "-") -> None:
    """Fails with the rule and each import that breaks it. A file may import its `own` package."""
    broken = [
        f"{path.relative_to(BACKEND)} imports {name}"
        for path in files
        for name in sorted(imports(path))
        if f"{name}.".startswith(tuple(f"{package}." for package in packages))
        and not name.startswith(f"{own}.")
    ]
    assert not broken, "\n".join([rule, *broken])


def test_slices_do_not_import_each_other() -> None:
    rule = "A slice can't import another slice. Move what both need to shared/, or repeat it."
    for path in python_files("features"):
        check(rule, [path], "features", ".", own=f"features.{path.parent.name}")


def test_shared_code_imports_no_slice() -> None:
    check("shared/ can't import a slice.", python_files("shared"), "features", ".")


def test_only_tests_import_the_hosts() -> None:
    files = python_files("features", tests=False) + python_files("shared", tests=False)
    check("Only tests can import hosts/ or bootstrap/.", files, "hosts", "bootstrap")


def test_logic_knows_no_framework() -> None:
    files = [path for path in python_files("features", tests=False) if path.name not in ADAPTERS]
    rule = "Only cli.py, db.py and web.py can use a framework. Pass in what the logic needs."
    check(rule, files, "argparse", "fastapi", "sqlalchemy", "starlette")
