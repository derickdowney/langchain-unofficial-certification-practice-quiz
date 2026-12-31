from collections.abc import Sequence

from sqlalchemy import RowMapping, func, select
from sqlalchemy.orm import Session

from shared.models import Attempt, AttemptAnswer, QuestionRevision


def load_attempts(session: Session, user_id: str) -> Sequence[RowMapping]:
    """The user's quizzes with their answers, the newest first.

    It's one query, because another device can finish a quiz between two. The list would then
    contradict itself.
    """
    answer = func.json_build_object(
        *("question_id", QuestionRevision.question_id),
        *("revision_id", AttemptAnswer.revision_id),
        *("choice_order", AttemptAnswer.choice_order),
        *("selected", AttemptAnswer.selected),
        *("correct", AttemptAnswer.correct),
    )
    quizzes = session.execute(
        select(
            Attempt.quiz_id.label("id"),
            Attempt.mode,
            Attempt.settings,
            Attempt.bank_version,
            Attempt.started_at,
            Attempt.finished_at,
            func.json_agg(answer).aggregate_order_by(AttemptAnswer.position).label("answers"),
        )
        .join(AttemptAnswer, AttemptAnswer.attempt_id == Attempt.id)
        .join(QuestionRevision, QuestionRevision.id == AttemptAnswer.revision_id)
        .where(Attempt.user_id == user_id)
        .group_by(Attempt.id)
        .order_by(func.coalesce(Attempt.finished_at, Attempt.started_at).desc(), Attempt.id.desc())
    )
    return quizzes.mappings().all()
