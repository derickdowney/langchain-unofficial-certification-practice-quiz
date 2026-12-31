from collections.abc import Collection

from features.get_question_revisions.handler import GetQuestionRevisions


class FakeDatabase:
    def __init__(self) -> None:
        self.questions = {1: "one", 2: "two", 3: "three"}
        self.asked: list[list[int]] = []

    def load(self, ids: Collection[int]) -> dict[int, str]:
        self.asked.append(list(ids))
        return {id: self.questions[id] for id in ids if id in self.questions}


def test_loads_each_revision_only_once() -> None:
    database = FakeDatabase()
    get_revisions = GetQuestionRevisions(database.load)

    assert get_revisions([2, 1, 2]) == ["one", "two"]
    assert get_revisions([3, 1]) == ["one", "three"]
    assert get_revisions([3, 2, 1]) == ["one", "two", "three"]
    assert database.asked == [[1, 2], [3]]


def test_asks_again_for_an_unknown_one() -> None:
    database = FakeDatabase()
    get_revisions = GetQuestionRevisions(database.load)

    assert get_revisions([1, 4]) == ["one"]
    database.questions[4] = "four"
    assert get_revisions([1, 4]) == ["one", "four"]
    assert database.asked == [[1, 4], [4]]
