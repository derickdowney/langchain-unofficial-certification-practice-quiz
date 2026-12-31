from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from hosts.cli import main
from shared.deps import AppDeps
from shared.models import BankPublication


def run(session_factory: sessionmaker[Session]) -> int:
    deps = AppDeps(
        session_factory=session_factory,
        app_env="test",
        app_version="test",
        content_dir=Path("unused"),
    )
    return main(["get-question-bank"], deps)


@pytest.mark.usefixtures("bank")
def test_prints_what_the_api_answers(
    api: TestClient,
    db_session: Session,
    session_factory: sessionmaker[Session],
    capsys: pytest.CaptureFixture[str],
) -> None:
    db_session.add(BankPublication(version="abc", question_count=3))
    db_session.flush()

    assert run(session_factory) == 0
    response = api.get("/api/question-bank")
    assert len(response.json()["questions"]) == 3
    assert capsys.readouterr().out == response.text + "\n"


def test_nothing_published_is_an_error(
    session_factory: sessionmaker[Session], capsys: pytest.CaptureFixture[str]
) -> None:
    assert run(session_factory) == 1
    output = capsys.readouterr()
    assert output.out == ""
    assert output.err == "No question bank has been published yet\n"
