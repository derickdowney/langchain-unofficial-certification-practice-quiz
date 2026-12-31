"""The `get-question-bank` command: prints what `GET /api/question-bank` answers.

A deploy puts that into the app's image as a file (`AppDeps.bank_file`).
"""

import argparse
import sys

from features.get_question_bank.db import load_bank, load_version
from features.get_question_bank.web import to_response
from shared.deps import AppDeps


def register(
    subparsers: argparse._SubParsersAction[argparse.ArgumentParser], deps: AppDeps
) -> None:
    parser = subparsers.add_parser(
        "get-question-bank", help="print the question bank in the database as JSON"
    )
    parser.set_defaults(run=lambda args: _run(deps))


def _run(deps: AppDeps) -> int:
    with deps.session_factory() as session:
        version = load_version(session)
        bank = load_bank(session, version) if version else None
    if bank is None:
        print("No question bank has been published yet", file=sys.stderr)
        return 1
    print(to_response(bank).model_dump_json())
    return 0
