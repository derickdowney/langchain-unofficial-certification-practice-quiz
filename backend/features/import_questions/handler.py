"""Work out how to bring the database in line with the question bank, and do it.

Everything here is pure: `cli.py` passes in the bank, from `content.py`, and the database functions.
"""

from collections.abc import Callable
from dataclasses import dataclass

from features.import_questions.content import Bank, Topic, bank_version
from features.import_questions.schema import TopicPath


@dataclass(frozen=True)
class CurrentTopic:
    position: int
    retired: bool


@dataclass(frozen=True)
class CurrentQuestion:
    tags: tuple[str, ...]  # sorted
    retired: bool
    revision: int  # the latest revision's number
    content_hash: str  # the latest revision's


@dataclass(frozen=True)
class CurrentState:
    """What the database holds before an import, including everything retired."""

    topics: dict[TopicPath, CurrentTopic]
    questions: dict[str, CurrentQuestion]
    version: str | None  # None if no bank was ever published


@dataclass(frozen=True)
class NewRevision:
    question_id: str
    number: int


@dataclass(frozen=True)
class SyncPlan:
    """The changes that bring the database in line with the files.

    A question can be in several lists. A restored one may also have new tags or a new revision.
    """

    add_topics: tuple[Topic, ...]
    reorder_topics: tuple[Topic, ...]  # with their new positions
    retire_topics: tuple[TopicPath, ...]
    restore_topics: tuple[TopicPath, ...]
    add_questions: tuple[str, ...]  # each also needs its first revision
    add_revisions: tuple[NewRevision, ...]  # for questions the database already has
    retag_questions: tuple[str, ...]
    retire_questions: tuple[str, ...]
    restore_questions: tuple[str, ...]
    new_version: str | None  # None if the bank is the same as the published one


class ImportQuestions:
    def __init__(
        self,
        lock: Callable[[], None],
        load_current_state: Callable[[], CurrentState],
        apply_plan: Callable[[SyncPlan, Bank], None],
    ) -> None:
        self._lock = lock
        self._load_current_state = load_current_state
        self._apply_plan = apply_plan

    def __call__(self, bank: Bank) -> SyncPlan:
        # Lock before loading. Otherwise two imports could both plan from the same old state.
        self._lock()
        plan = plan_sync(bank, self._load_current_state())
        self._apply_plan(plan, bank)
        return plan


def plan_sync(bank: Bank, current: CurrentState) -> SyncPlan:
    topic_paths = {topic.path for topic in bank.topics}
    old_topics = [(topic, current.topics.get(topic.path)) for topic in bank.topics]
    question_ids = {question.id for question in bank.questions}
    old_questions = [(question, current.questions.get(question.id)) for question in bank.questions]
    version = bank_version(bank)
    return SyncPlan(
        add_topics=tuple(topic for topic, old in old_topics if old is None),
        reorder_topics=tuple(
            topic for topic, old in old_topics if old and old.position != topic.position
        ),
        retire_topics=tuple(
            path
            for path, old in current.topics.items()
            if path not in topic_paths and not old.retired
        ),
        restore_topics=tuple(topic.path for topic, old in old_topics if old and old.retired),
        add_questions=tuple(question.id for question, old in old_questions if old is None),
        add_revisions=tuple(
            NewRevision(question.id, old.revision + 1)
            for question, old in old_questions
            if old and old.content_hash != question.content_hash
        ),
        retag_questions=tuple(
            question.id for question, old in old_questions if old and old.tags != question.tags
        ),
        retire_questions=tuple(
            question_id
            for question_id, old in current.questions.items()
            if question_id not in question_ids and not old.retired
        ),
        restore_questions=tuple(
            question.id for question, old in old_questions if old and old.retired
        ),
        new_version=None if version == current.version else version,
    )
