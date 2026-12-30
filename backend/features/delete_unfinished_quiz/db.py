from uuid import UUID

from sqlalchemy import delete
from sqlalchemy.orm import Session

from shared.models import Attempt


def delete_quiz_if_unfinished(session: Session, user_id: str, quiz_id: UUID) -> None:
    """If another request is just finishing the quiz, this waits for it, and deletes nothing."""
    session.execute(
        delete(Attempt).where(
            Attempt.user_id == user_id, Attempt.quiz_id == quiz_id, Attempt.finished_at.is_(None)
        )
    )
