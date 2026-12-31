import os
import subprocess
import sys
from pathlib import Path

from bootstrap.settings import BACKEND_DIR

ASK = """
from fastapi.testclient import TestClient
from bootstrap.web import app
print(TestClient(app).get("/api/question-bank").text)
"""


def test_the_question_bank_comes_from_the_file_in_the_settings(tmp_path: Path) -> None:
    """Otherwise nobody would notice: the site would go on with the same questions, but wake the
    database for every visitor."""
    file = tmp_path / "question-bank.json"
    file.write_text('{"format":2,"version":"abc","topics":[],"questions":[]}')
    env = os.environ | {
        "BANK_FILE": str(file),
        "DATABASE_URL": "postgresql+psycopg://localhost:1/none",
        "OTEL_EXPORTER_OTLP_ENDPOINT": "",
    }
    # In a process of its own, because `bootstrap.web` builds the app when it's imported.
    result = subprocess.run(
        [sys.executable, "-c", ASK], cwd=BACKEND_DIR, env=env, capture_output=True, text=True
    )
    assert result.stdout == file.read_text() + "\n", result.stderr
