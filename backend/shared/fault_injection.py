"""Breaks API routes on purpose, so that the owner can practice handling an incident.

It is off unless the setting `FAULT_INJECTION` names routes and faults.
"""

import asyncio
import logging
import re
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Literal

from fastapi import FastAPI
from starlette.routing import Match
from starlette.types import ASGIApp, Receive, Scope, Send

from shared.telemetry import set_attributes

logger = logging.getLogger(__name__)

ENTRY = re.compile(r"(?P<path>/api/[^\s=]+)=(?:error|slow:(?P<seconds>\d+(?:\.\d+)?))")


@dataclass(frozen=True)
class Fault:
    kind: Literal["error", "slow"]
    seconds: float = 0


class InjectedFault(Exception):
    """The crash of a route that should fail."""


def parse_faults(setting: str) -> dict[str, Fault]:
    """Read e.g. `/api/question-bank=slow:5,/api/health=error` as a fault for each path.

    Raises ValueError for anything else: a typo must not look like a drill in which nothing breaks.
    """
    faults: dict[str, Fault] = {}
    for entry in setting.split(",") if setting.strip() else []:
        match = ENTRY.fullmatch(entry.strip())
        if match is None:
            raise ValueError(
                f"FAULT_INJECTION has the entry '{entry.strip()}', which is neither like "
                "/api/question-bank=error nor like /api/question-bank=slow:5"
            )
        path, seconds = match["path"], match["seconds"]
        if path in faults:
            raise ValueError(f"FAULT_INJECTION has two faults for {path}")
        faults[path] = Fault("slow", float(seconds)) if seconds else Fault("error")
    return faults


class FaultInjection:
    """Fails or delays the requests whose path has a fault. All others pass through."""

    def __init__(self, app: ASGIApp, faults: Mapping[str, Fault]) -> None:
        self.app = app
        self.faults = faults

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        fault = self.faults.get(scope["path"]) if scope["type"] == "http" else None
        if fault:
            # Marks the request in Honeycomb, so that nobody takes a drill for a real problem.
            set_attributes({"fault.injected": fault.kind})
            if fault.kind == "error":
                # Not just a 500 response, because the trace should look like a real crash.
                raise InjectedFault(f"{scope['path']} fails on purpose (FAULT_INJECTION)")
            await asyncio.sleep(fault.seconds)
        await self.app(scope, receive, send)


def inject_faults(app: FastAPI, faults: Mapping[str, Fault]) -> None:
    """Break the app's routes as `faults` says, and log a warning about it.

    Raises ValueError for a path that no route has, because nothing would break there either.
    """
    for path in faults:
        scope = {"type": "http", "method": "GET", "path": path, "root_path": "", "headers": []}
        if all(route.matches(scope)[0] is Match.NONE for route in app.routes):
            raise ValueError(f"FAULT_INJECTION names {path}, but the API has no such route")
    logger.warning("Fault injection is on: %s", dict(faults))
    app.add_middleware(FaultInjection, faults=faults)
