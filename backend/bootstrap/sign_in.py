"""Makes what signing in needs from the settings, with the client for WorkOS."""

from functools import cache
from typing import TYPE_CHECKING

import httpx2
from cryptography.fernet import Fernet
from opentelemetry.sdk.trace import TracerProvider

from bootstrap.settings import Settings
from shared.session import Sessions, SignInDeps
from shared.telemetry import instrument_httpx2_client

if TYPE_CHECKING:
    from workos import WorkOSClient


def make_sign_in(settings: Settings, provider: TracerProvider) -> SignInDeps | None:
    """Give None if sign-in is off. `Settings` has made sure that it's all four values or none."""
    api_key, client_id = settings.workos_api_key, settings.workos_client_id
    password, redirect_uri = settings.workos_cookie_password, settings.workos_redirect_uri
    if not (api_key and client_id and password and redirect_uri):
        return None

    @cache
    def workos() -> WorkOSClient:
        # Imported here, because it takes 0.3 seconds, and most visitors never sign in.
        from workos import WorkOSClient

        # A new connection for each call. Lambda pauses the app between requests and drops idle
        # connections meanwhile, so an old one could fail.
        client = httpx2.Client(limits=httpx2.Limits(max_keepalive_connections=0))
        instrument_httpx2_client(client, provider)
        return WorkOSClient(
            api_key=api_key,
            client_id=client_id,
            base_url=settings.workos_base_url,
            http_client=client,
            # API Gateway gives up after 30 seconds. Before a retry, the SDK would sleep for as long
            # as WorkOS asks, up to a minute. Trying again is quick for the visitor: WorkOS still
            # knows them.
            request_timeout=5,
            max_retries=0,
        )

    return SignInDeps(
        workos=workos,
        sessions=Sessions(workos),
        cookie_key=Fernet(password),
        redirect_uri=redirect_uri,
    )
