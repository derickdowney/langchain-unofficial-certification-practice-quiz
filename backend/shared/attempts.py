"""Quizzes in an account: what their JSON may hold, and the rule for saving their answers.

The first answer to a question counts, and nothing overwrites it. So the same answers can come
twice, or late, or from two devices at the same moment.
"""

from collections.abc import Collection, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Annotated, Any

from pydantic import AwareDatetime, BaseModel, Field, PlainSerializer
from sqlalchemy import select
from sqlalchemy.orm import Session

from shared.grading import is_correct
from shared.models import Attempt, AttemptAnswer, QuestionRevision
from shared.telemetry import set_attributes

# What a request may hold: far more than any real quiz has. Something that doesn't fit into the
# database would otherwise crash the request, instead of being refused.
MAX_QUESTIONS = 2_000
Id = Annotated[int, Field(ge=0, lt=2**31)]  # of a choice, or of a question's revision
ChoiceIds = Annotated[list[Id], Field(max_length=20)]
# A browser's clock can be very wrong. But Python can't read every time in the years 1 and 9999.
Time = Annotated[
    AwareDatetime,
    Field(ge=datetime(1900, 1, 1, tzinfo=UTC), lt=datetime(9999, 1, 1, tzinfo=UTC)),
]


def to_browser_time(time: datetime) -> str:
    """Write a time as JavaScript does, e.g. `2026-12-16T21:43:42.000Z`.

    The browser compares times as text, so its own and the server's must look the same.
    """
    return time.astimezone(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")


BrowserTime = Annotated[datetime, PlainSerializer(to_browser_time)]


class SavedAnswers(BaseModel):
    """What the account has of a quiz now: the answers to its first questions, in their order."""

    answers: list[list[int]]
    finished_at: BrowserTime | None


@dataclass(frozen=True)
class SavedQuiz:
    """A quiz in the account. Whoever has one has locked it, until the end of the transaction."""

    attempt: Attempt
    questions: Sequence[AttemptAnswer]  # in their order


def places_to_fill(
    saved: Sequence[list[int] | None], sent: Sequence[list[int]]
) -> list[tuple[int, list[int]]]:
    """Which answers are new, each with its place in the quiz."""
    return [(place, answer) for place, answer in enumerate(sent) if saved[place] is None]


def load_questions(session: Session, attempt: Attempt) -> Sequence[AttemptAnswer]:
    return session.scalars(
        select(AttemptAnswer)
        .where(AttemptAnswer.attempt_id == attempt.id)
        .order_by(AttemptAnswer.position)
    ).all()


def save_answers(
    session: Session, quiz: SavedQuiz, sent: Sequence[list[int]], finished_at: datetime | None
) -> SavedAnswers:
    """Grade the answers that are new, and save them. The caller commits.

    `finished_at` counts only if they are the last ones. Without it, the quiz ends now.
    """
    questions = quiz.questions
    new = places_to_fill([question.selected for question in questions], sent)
    choices = _load_choices(session, {questions[place].revision_id for place, _ in new})
    for place, selected in new:
        question = questions[place]
        question.selected = selected
        question.correct = is_correct(choices[question.revision_id], selected)

    answers = [question.selected for question in questions if question.selected is not None]
    if new and len(answers) == len(questions):
        quiz.attempt.finished_at = finished_at or datetime.now(UTC)
    set_attributes(
        {
            "quiz.mode": quiz.attempt.mode,
            "quiz.question_count": len(questions),
            "quiz.answer_count": len(answers),
        }
    )
    return SavedAnswers(answers=answers, finished_at=quiz.attempt.finished_at)


def _load_choices(
    session: Session, revision_ids: Collection[int]
) -> dict[int, list[dict[str, Any]]]:
    if not revision_ids:
        return {}
    rows = session.execute(
        select(QuestionRevision.id, QuestionRevision.choices).where(
            QuestionRevision.id.in_(revision_ids)
        )
    )
    return {id: choices for id, choices in rows}
