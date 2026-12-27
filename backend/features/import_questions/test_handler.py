from dataclasses import replace
from typing import Any

import pytest

from features.import_questions.content import Bank, Topic, bank_version
from features.import_questions.handler import (
    CurrentQuestion,
    CurrentState,
    CurrentTopic,
    ImportQuestions,
    NewRevision,
    SyncPlan,
    plan_sync,
)
from features.import_questions.test_content import (
    COLORS,
    COLORS_FILE,
    FILES,
    SUMS,
    SUMS_FILE,
    bank_of,
    edit,
)

EMPTY = CurrentState(topics={}, questions={}, version=None)
NO_CHANGES = SyncPlan((), (), (), (), (), (), (), (), (), None)


def state_of(bank: Bank, retired: tuple[str, ...] = ()) -> CurrentState:
    """The database after a first import of `bank`, with some questions since retired."""
    return CurrentState(
        topics={topic.path: CurrentTopic(topic.position, retired=False) for topic in bank.topics},
        questions={
            q.id: CurrentQuestion(q.tags, q.id in retired, revision=1, content_hash=q.content_hash)
            for q in bank.questions
        },
        version=bank_version(bank),
    )


def outline(*names: str) -> Bank:
    topics = tuple(Topic((name,), position) for position, name in enumerate(names))
    return Bank(topics, approved_tags=(), questions=())


def test_plan_for_an_empty_database_adds_everything() -> None:
    bank = bank_of(FILES)
    assert plan_sync(bank, EMPTY) == replace(
        NO_CHANGES,
        add_topics=bank.topics,
        add_questions=("two-plus-two", "sums-are-fun", "warm-colors"),
        new_version=bank_version(bank),
    )


def test_plan_is_empty_when_nothing_changed() -> None:
    bank = bank_of(FILES)
    assert plan_sync(bank, state_of(bank)) == NO_CHANGES


@pytest.mark.parametrize(
    ("edits", "expected"),
    [
        ({"1 + 1 is 2.": "2 is 1 + 1."}, {"add_revisions": (NewRevision("sums-are-fun", 2),)}),
        ({"easy, arithmetic": "easy"}, {"retag_questions": ("sums-are-fun",)}),
        (
            {"1 + 1 is 2.": "2 is 1 + 1.", "easy, arithmetic": "easy"},
            {
                "add_revisions": (NewRevision("sums-are-fun", 2),),
                "retag_questions": ("sums-are-fun",),
            },
        ),
    ],
    ids=["prompt", "tags", "both"],
)
def test_plan_for_an_edited_question(edits: dict[str, str], expected: dict[str, Any]) -> None:
    sums = SUMS
    for old, new in edits.items():
        sums = edit(sums, old, new)
    before, after = bank_of(FILES), bank_of(FILES | {SUMS_FILE: sums})

    assert bank_version(after) != bank_version(before)
    assert plan_sync(after, state_of(before)) == replace(
        NO_CHANGES, **expected, new_version=bank_version(after)
    )


def test_plan_retires_a_removed_question_only_once() -> None:
    before = bank_of(FILES)
    after = bank_of(FILES | {SUMS_FILE: SUMS[: SUMS.index("Q: 1 + 1")]})
    plan = plan_sync(after, state_of(before))
    assert plan == replace(
        NO_CHANGES, retire_questions=("sums-are-fun",), new_version=bank_version(after)
    )

    already_retired = replace(
        state_of(before, retired=("sums-are-fun",)), version=bank_version(after)
    )
    assert plan_sync(after, already_retired) == NO_CHANGES


def test_plan_restores_a_question_that_came_back() -> None:
    bank = bank_of(FILES)
    current = state_of(bank, retired=("warm-colors",))
    assert plan_sync(bank, current) == replace(NO_CHANGES, restore_questions=("warm-colors",))

    changed = bank_of(FILES | {COLORS_FILE: edit(COLORS, "Which are", "Name the")})
    assert plan_sync(changed, current) == replace(
        NO_CHANGES,
        restore_questions=("warm-colors",),
        add_revisions=(NewRevision("warm-colors", 2),),
        new_version=bank_version(changed),
    )


def test_plan_for_a_question_moved_to_another_topic() -> None:
    before = bank_of(FILES)
    after = bank_of(FILES | {COLORS_FILE: edit(COLORS, "### Colors & Shapes", "### Colors")})
    assert plan_sync(after, state_of(before)) == replace(
        NO_CHANGES,
        add_topics=(Topic(("Course", "Basics", "Colors"), 3),),
        retire_topics=(("Course", "Basics", "Colors & Shapes"),),
        add_revisions=(NewRevision("warm-colors", 2),),
        new_version=bank_version(after),
    )


def test_plan_for_a_changed_outline() -> None:
    before, after = outline("A", "B", "C"), outline("B", "A", "D")
    assert plan_sync(after, state_of(before)) == replace(
        NO_CHANGES,
        add_topics=(Topic(("D",), 2),),
        reorder_topics=(Topic(("B",), 0), Topic(("A",), 1)),
        retire_topics=(("C",),),
        new_version=bank_version(after),
    )


def test_plan_restores_a_topic_that_came_back() -> None:
    bank = outline("A")
    current = replace(state_of(bank), topics={("A",): CurrentTopic(position=3, retired=True)})
    assert plan_sync(bank, current) == replace(
        NO_CHANGES, restore_topics=(("A",),), reorder_topics=(Topic(("A",), 0),)
    )


def test_import_locks_before_it_loads_and_applies() -> None:
    bank = bank_of(FILES)
    calls: list[object] = []

    def load() -> CurrentState:
        calls.append("load")
        return EMPTY

    plan = ImportQuestions(
        lock=lambda: calls.append("lock"),
        load_current_state=load,
        apply_plan=lambda plan, bank: calls.append((plan, bank)),
    )(bank)

    assert plan == plan_sync(bank, EMPTY)
    assert calls == ["lock", "load", (plan, bank)]
