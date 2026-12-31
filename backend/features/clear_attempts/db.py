from sqlalchemy import delete
from sqlalchemy.orm import Session

from shared.models import Attempt


def delete_finished_quizzes(session: Session, user_id: str) -> None:
    session.execute(
        delete(Attempt).where(Attempt.user_id == user_id, Attempt.finished_at.is_not(None))
    )
