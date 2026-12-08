"""Rebuilding the website, so published blog changes go live.

The website is a static build, so each post page exists only after a build. A Vercel Deploy
Hook starts one; Vercel keeps the previous version online until the new one is ready.
"""

from typing import Protocol

import httpx
import structlog
from fastapi import Request

from khidmat_api.core.config import Settings

logger = structlog.get_logger("khidmat.blog")

_HOOK_TIMEOUT_SECONDS = 10.0


class SiteBuilder(Protocol):
    enabled: bool

    async def rebuild(self) -> bool:
        """Start a rebuild. True when it was accepted."""
        ...


class DeployHook:
    enabled = True

    def __init__(self, url: str) -> None:
        self._url = url

    async def rebuild(self) -> bool:
        try:
            async with httpx.AsyncClient(timeout=_HOOK_TIMEOUT_SECONDS) as client:
                response = await client.post(self._url)
        except httpx.HTTPError as exc:
            logger.warning("site_rebuild_failed", error=type(exc).__name__)
            return False
        if response.is_error:
            logger.warning("site_rebuild_failed", status=response.status_code)
            return False
        logger.info("site_rebuild_started")
        return True


class NoDeployHook:
    enabled = False

    async def rebuild(self) -> bool:
        return False


def create_site_builder(settings: Settings) -> SiteBuilder:
    url = settings.site_deploy_hook_url
    return DeployHook(url.get_secret_value()) if url else NoDeployHook()


def get_site_builder(request: Request) -> SiteBuilder:
    builder: SiteBuilder = request.app.state.site_builder
    return builder


async def rebuild_site(builder: SiteBuilder) -> str:
    """The status shown to staff: started, not_configured or failed."""
    if not builder.enabled:
        return "not_configured"
    return "started" if await builder.rebuild() else "failed"
