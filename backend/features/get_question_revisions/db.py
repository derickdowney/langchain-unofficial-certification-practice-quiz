from collections.abc import Collection, Sequence

from sqlalchemy import RowMapping, select
from sqlalchemy.orm import Session

from shared.models import Question, QuestionRevision, Topic


def load_revisions(session: Session, ids: Collection[int]) -> Sequence[RowMapping]:
    """The questions as they were in these revisions, retired ones too. The tags are today's."""
    revisions = session.execute(
        select(
            QuestionRevision.question_id.label("id"),
            QuestionRevision.id.label("revision_id"),
            QuestionRevision.type,
            QuestionRevision.section,
            Topic.path.label("topic"),
            QuestionRevision.prompt,
            QuestionRevision.choices,
            QuestionRevision.explanation,
            QuestionRevision.sources,
            Question.tags,
        )
        .join(Question, Question.id == QuestionRevision.question_id)
        .join(Topic, Topic.id == QuestionRevision.topic_id)
        .where(QuestionRevision.id.in_(ids))
        .order_by(QuestionRevision.id)
    )
    return revisions.mappings().all()
