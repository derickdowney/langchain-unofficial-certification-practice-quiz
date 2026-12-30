from datetime import UTC, datetime
from uuid import UUID

import pytest
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from shared.models import Attempt, AttemptAnswer, Question, QuestionRevision, Topic

CHOICES = [{"id": 0, "text": "True", "correct": True}, {"id": 1, "text": "False", "correct": False}]


@pytest.fixture
def topic(db_session: Session) -> Topic:
    topic = Topic(path=["Course", "Sums"], position=0)
    db_session.add_all([topic, Question(id="one-plus-one")])
    db_session.flush()
    return topic


def revision(
    topic: Topic, number: int = 1, type: str = "true_false", section: str = "test"
) -> QuestionRevision:
    return QuestionRevision(
        question_id="one-plus-one",
        number=number,
        content_hash="abc",
        topic_id=topic.id,
        type=type,
        section=section,
        prompt="1 + 1 is 2.",
        choices=CHOICES,
        sources=["a book"],
    )


def test_saves_a_question_with_its_topic_and_revision(db_session: Session, topic: Topic) -> None:
    saved = revision(topic)
    db_session.add(saved)
    db_session.flush()
    db_session.expire_all()

    assert topic.path == ["Course", "Sums"]
    assert topic.retired_at is None
    assert saved.choices == CHOICES
    assert saved.sources == ["a book"]
    assert saved.created_at.tzinfo is not None


def test_tags_default_to_an_empty_list(db_session: Session) -> None:
    untagged, tagged = Question(id="untagged"), Question(id="tagged", tags=["easy", "sums"])
    db_session.add_all([untagged, tagged])
    db_session.flush()
    db_session.expire_all()

    assert untagged.tags == []
    assert tagged.tags == ["easy", "sums"]


@pytest.mark.parametrize(
    ("type", "section", "constraint"),
    [
        ("essay", "test", "ck_question_revisions_type"),
        ("true_false", "design", "ck_question_revisions_section"),
    ],
)
def test_rejects_an_unknown_type_or_section(
    db_session: Session, topic: Topic, type: str, section: str, constraint: str
) -> None:
    db_session.add(revision(topic, type=type, section=section))
    with pytest.raises(IntegrityError, match=constraint):
        db_session.flush()


def test_rejects_a_repeated_revision_number(db_session: Session, topic: Topic) -> None:
    db_session.add_all([revision(topic, number=1), revision(topic, number=2)])
    db_session.flush()
    db_session.add(revision(topic, number=2))
    with pytest.raises(IntegrityError, match="uq_question_revisions_question_id"):
        db_session.flush()


def attempt(user_id: str = "user_1", mode: str = "exam") -> Attempt:
    return Attempt(
        user_id=user_id,
        quiz_id=UUID(int=1),
        mode=mode,
        settings=None,
        bank_version="3f9a1c",
        started_at=datetime(2026, 12, 16, tzinfo=UTC),
    )


def test_settings_that_are_missing_are_an_empty_column(db_session: Session) -> None:
    db_session.add(attempt())
    db_session.flush()
    # JSON has a null of its own, which isn't an empty column.
    assert db_session.scalar(select(func.jsonb_typeof(Attempt.settings))) is None


def test_rejects_an_unknown_mode(db_session: Session) -> None:
    db_session.add(attempt(mode="game"))
    with pytest.raises(IntegrityError, match="ck_attempts_mode"):
        db_session.flush()


def test_each_account_has_a_quiz_only_once(db_session: Session) -> None:
    db_session.add_all([attempt("user_1"), attempt("user_2")])
    db_session.flush()
    db_session.add(attempt("user_1"))
    with pytest.raises(IntegrityError, match="uq_attempts_user_id"):
        db_session.flush()


@pytest.mark.parametrize(
    ("selected", "correct", "allowed"),
    [
        (None, None, True),
        ([1], False, True),
        ([], False, True),  # Choosing nothing is an answer, too
        ([1], None, False),
        (None, False, False),
    ],
)
def test_an_answer_is_always_graded(
    db_session: Session,
    bank: dict[str, int],
    selected: list[int] | None,
    correct: bool | None,
    allowed: bool,
) -> None:
    quiz = attempt()
    db_session.add(quiz)
    db_session.flush()
    answer = AttemptAnswer(
        attempt_id=quiz.id,
        position=0,
        revision_id=bank["sky-color"],
        selected=selected,
        correct=correct,
    )
    db_session.add(answer)
    if allowed:
        db_session.flush()
    else:
        with pytest.raises(IntegrityError, match="ck_attempt_answers_answered_or_open"):
            db_session.flush()


def test_a_deleted_quiz_takes_its_answers_along(db_session: Session, bank: dict[str, int]) -> None:
    quizzes = [attempt("user_1"), attempt("user_2")]
    db_session.add_all(quizzes)
    db_session.flush()
    revision_id = bank["sky-color"]
    db_session.add_all(
        AttemptAnswer(attempt_id=quiz.id, position=0, revision_id=revision_id) for quiz in quizzes
    )
    db_session.flush()

    db_session.execute(delete(Attempt).where(Attempt.user_id == "user_1"))
    assert db_session.scalars(select(AttemptAnswer.attempt_id)).all() == [quizzes[1].id]
