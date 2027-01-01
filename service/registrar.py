"""Keep the host-side provider registered with Weaver while the app is running."""

from __future__ import annotations

import asyncio
import logging
import time
from contextlib import suppress

import httpx

from .models import ProviderRegistration

logger = logging.getLogger(__name__)
RETRY_DELAYS_S = (1.0, 2.0, 5.0)


class Registrar:
    def __init__(
        self,
        weaver_url: str,
        registration: ProviderRegistration,
        heartbeat_interval_s: float,
        *,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._base_url = f"{weaver_url.rstrip('/')}/api/v1/cloths/providers/"
        self._registration = registration
        self._interval = heartbeat_interval_s
        self._transport = transport
        self.registered = False
        self.last_heartbeat_ms: int | None = None

    async def __aenter__(self) -> Registrar:
        self._client = httpx.AsyncClient(
            base_url=self._base_url, transport=self._transport, timeout=2.0, trust_env=False
        )
        self._task = asyncio.create_task(self._run(), name="weaver-registrar")
        return self

    async def _run(self) -> None:
        payload = self._registration.model_dump(mode="json")
        heartbeat = f"{self._registration.provider_id}/heartbeat"
        attempt = 0
        while True:
            try:
                if self.registered:
                    response = await self._client.post(heartbeat)
                    if response.status_code == 404:
                        # Weaver lost the lease. Restore it without waiting another interval.
                        self.registered = False
                        continue
                    response.raise_for_status()
                    self.last_heartbeat_ms = time.time_ns() // 1_000_000
                else:
                    response = await self._client.post("register", json=payload)
                    response.raise_for_status()
                    self.registered = True
            except httpx.HTTPError as exc:
                self.registered = False
                delay = RETRY_DELAYS_S[attempt]
                attempt = min(attempt + 1, len(RETRY_DELAYS_S) - 1)
                logger.warning("Weaver unavailable (%s), retrying registration in %gs", exc, delay)
                await asyncio.sleep(delay)
            else:
                attempt = 0
                await asyncio.sleep(self._interval)

    async def __aexit__(self, exc_type, exc_value, traceback) -> None:
        # Stop the writer first so a late retry cannot recreate a deleted lease.
        self._task.cancel()
        try:
            with suppress(asyncio.CancelledError):
                await self._task
            async with asyncio.timeout(2.0):
                response = await self._client.delete(self._registration.provider_id)
                if response.status_code != 404:
                    response.raise_for_status()
        except (TimeoutError, httpx.HTTPError) as exc:
            logger.warning("Weaver deregistration failed (%s)", exc)
        finally:
            self.registered = False
            await self._client.aclose()
