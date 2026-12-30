"""Save the answers to a quiz that the account already has."""

from collections.abc import Callable
from datetime import datetime
from typing import Literal

from shared.attempts import SavedAnswers, SavedQuiz
from shared.result import Err, Ok, Result

type Refusal = Literal["unknown_quiz", "too_many_answers"]


class SubmitAnswers:
    def __init__(
        self,
        lock_quiz: Callable[[], SavedQuiz | None],
        save_answers: Callable[[SavedQuiz, list[list[int]], datetime | None], SavedAnswers],
    ) -> None:
        self._lock_quiz = lock_quiz
        self._save_answers = save_answers

    def __call__(
        self, answers: list[list[int]], finished_at: datetime | None
    ) -> Result[SavedAnswers, Refusal]:
        quiz = self._lock_quiz()
        if quiz is None:
            return Err("unknown_quiz")
        if len(answers) > len(quiz.questions):
            return Err("too_many_answers")
        return Ok(self._save_answers(quiz, answers, finished_at))
