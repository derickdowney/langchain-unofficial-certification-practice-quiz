from uuid import UUID

from sqlalchemy import delete, exists, select
from sqlalchemy.orm import Session

from shared.models import Attempt, AttemptAnswer


def delete_quiz_if_unfinished(
    session: Session, user_id: str, quiz_id: UUID, *, if_unanswered: bool
) -> None:
    """If another request is just saving answers to the quiz, this waits for it."""
    attempt_id = session.scalar(
        select(Attempt.id)
        .where(
            Attempt.user_id == user_id, Attempt.quiz_id == quiz_id, Attempt.finished_at.is_(None)
        )
        .with_for_update()
    )
    # A query of its own, or it wouldn't see the answers that this one has waited for.
    has_answers = exists().where(
        AttemptAnswer.attempt_id == attempt_id, AttemptAnswer.selected.is_not(None)
    )
    if attempt_id is None or (if_unanswered and session.scalar(select(has_answers))):
        return
    session.execute(delete(Attempt).where(Attempt.id == attempt_id))
