"""Give questions as they once were, for the results of older quizzes."""

from collections.abc import Callable, Collection, Mapping


class GetQuestionRevisions[Question]:
    """There is one for the server's whole life, because it keeps every revision that it loads.

    A revision never changes, so the database has to send it only once.
    """

    def __init__(self, load: Callable[[Collection[int]], Mapping[int, Question]]) -> None:
        self._load = load
        self._known: dict[int, Question] = {}

    def __call__(self, ids: Collection[int]) -> list[Question]:
        """Each of them once, in the order of their ids. Unknown ones are left out."""
        wanted = sorted(set(ids))
        missing = [id for id in wanted if id not in self._known]
        if missing:
            self._known.update(self._load(missing))
        return [self._known[id] for id in wanted if id in self._known]
