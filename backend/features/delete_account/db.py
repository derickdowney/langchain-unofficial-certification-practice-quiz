from sqlalchemy import delete
from sqlalchemy.orm import Session

from shared.models import Attempt


def delete_quizzes(session: Session, user_id: str) -> None:
    """Delete every quiz of this user, finished or not, with its answers."""
    session.execute(delete(Attempt).where(Attempt.user_id == user_id))
