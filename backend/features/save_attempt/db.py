from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from features.save_attempt.handler import AccountSize, SentAnswer, SentQuiz
from shared.attempts import SavedQuiz, load_questions
from shared.models import Attempt, AttemptAnswer, QuestionRevision


def lock_or_add(session: Session, user_id: str, quiz: SentQuiz) -> SavedQuiz:
    """The user's quiz with this ID. If it's new, it has no questions yet."""
    attempt = session.scalars(
        insert(Attempt)
        .values(
            user_id=user_id,
            quiz_id=quiz.id,
            mode=quiz.mode,
            # What an old quiz lacks must stay missing: the browser couldn't read `"tags": null`.
            settings=quiz.settings and quiz.settings.model_dump(exclude_unset=True),
            bank_version=quiz.bank_version,
            started_at=quiz.started_at,
        )
        .on_conflict_do_update(
            index_elements=[Attempt.user_id, Attempt.quiz_id],
            # This changes nothing. But with DO NOTHING, the quiz wouldn't be locked or returned.
            set_={"mode": Attempt.mode},
        )
        .returning(Attempt)
    ).one()
    return SavedQuiz(attempt, load_questions(session, attempt))


def load_question_ids(session: Session, revision_ids: list[int]) -> dict[int, str]:
    """Which question each revision belongs to. An unknown revision is left out."""
    rows = session.execute(
        select(QuestionRevision.id, QuestionRevision.question_id).where(
            QuestionRevision.id.in_(revision_ids)
        )
    )
    return {id: question_id for id, question_id in rows}


def measure_account(session: Session, user_id: str) -> AccountSize:
    """After `lock_or_add`, a new quiz counts with its settings, but it has no questions yet."""
    questions = (
        select(func.count())
        .select_from(AttemptAnswer)
        .join(Attempt, Attempt.id == AttemptAnswer.attempt_id)
        .where(Attempt.user_id == user_id)
    )
    settings = select(func.coalesce(func.sum(func.pg_column_size(Attempt.settings)), 0)).where(
        Attempt.user_id == user_id
    )
    return AccountSize(
        questions=session.scalars(questions).one(), settings=session.scalars(settings).one()
    )


def add_questions(session: Session, quiz: SavedQuiz, asked: list[SentAnswer]) -> SavedQuiz:
    questions = [
        AttemptAnswer(
            attempt_id=quiz.attempt.id,
            position=position,
            revision_id=answer.revision_id,
            choice_order=answer.choice_order,
        )
        for position, answer in enumerate(asked)
    ]
    session.add_all(questions)
    return SavedQuiz(quiz.attempt, questions)
