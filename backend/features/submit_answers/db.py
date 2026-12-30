from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from shared.attempts import SavedQuiz, load_questions
from shared.models import Attempt


def lock_quiz(session: Session, user_id: str, quiz_id: UUID) -> SavedQuiz | None:
    """The user's quiz, if they have it. Another request for it waits here for this one's end."""
    attempt = session.scalar(
        select(Attempt)
        .where(Attempt.user_id == user_id, Attempt.quiz_id == quiz_id)
        .with_for_update()
    )
    return SavedQuiz(attempt, load_questions(session, attempt)) if attempt else None
