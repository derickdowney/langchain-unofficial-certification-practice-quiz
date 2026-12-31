import httpx2
import pytest
from opentelemetry.sdk.trace import TracerProvider
from workos import RateLimitExceededError

from bootstrap.settings import Settings
from bootstrap.sign_in import make_sign_in
from conftest import FakeWorkOS


@pytest.mark.parametrize("value", [None, ""])
def test_without_the_settings_sign_in_is_off(value: str | None) -> None:
    settings = Settings(
        _env_file=None,
        database_url="unused",
        workos_api_key=value,
        workos_client_id=value,
        workos_cookie_password=value,
        workos_redirect_uri=value,
    )
    assert make_sign_in(settings, TracerProvider()) is None


def test_the_client_is_made_once(workos: FakeWorkOS) -> None:
    deps = workos.make_deps()
    assert deps.workos() is deps.workos()


def test_a_request_never_waits_for_a_second_try(workos: FakeWorkOS) -> None:
    # The SDK would sleep for this long before it tries again, but API Gateway gives up sooner.
    workos.respond = lambda request: httpx2.Response(429, headers={"Retry-After": "60"})
    with pytest.raises(RateLimitExceededError):
        workos.make_deps().workos().user_management.authenticate_with_code(code="code")

    [request] = workos.requests
    assert request.extensions["timeout"] == {"connect": 5, "read": 5, "write": 5, "pool": 5}
