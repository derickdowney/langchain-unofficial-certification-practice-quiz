from datetime import UTC, datetime, timedelta, timezone

import pytest

from shared.attempts import places_to_fill, to_browser_time


@pytest.mark.parametrize(
    ("saved", "sent", "new"),
    [
        ([None, None], [], []),
        ([None, None], [[1]], [(0, [1])]),
        ([[1], None], [[1], [0, 2]], [(1, [0, 2])]),
        # Another device was first, or this one is late.
        ([[1], None], [[0], [2]], [(1, [2])]),
        ([[1], [2]], [[1]], []),
        # Choosing nothing is an answer, too.
        ([[], None], [[1], []], [(1, [])]),
    ],
)
def test_only_places_without_an_answer_are_filled(
    saved: list[list[int] | None], sent: list[list[int]], new: list[tuple[int, list[int]]]
) -> None:
    assert places_to_fill(saved, sent) == new


@pytest.mark.parametrize(
    ("time", "written"),
    [
        (datetime(2026, 12, 16, 21, 43, 42, tzinfo=UTC), "2026-12-16T21:43:42.000Z"),
        # JavaScript has no microseconds. It leaves them out, and doesn't round.
        (datetime(2026, 12, 16, 21, 43, 42, 7_999, tzinfo=UTC), "2026-12-16T21:43:42.007Z"),
        # Postgres gives times in the time zone of its connection.
        (
            datetime(2026, 12, 17, 0, 43, 42, tzinfo=timezone(timedelta(hours=3))),
            "2026-12-16T21:43:42.000Z",
        ),
    ],
)
def test_times_are_written_as_javascript_does(time: datetime, written: str) -> None:
    assert to_browser_time(time) == written
