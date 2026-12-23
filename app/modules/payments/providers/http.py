"""Talking to a provider over HTTPS: what is the same for all of them.

Nothing a provider says in an error leaves this module but its codes: the text may repeat what it was
sent, and that holds keys and the payer's data.
"""

import logging
from collections.abc import Callable
from typing import Any

import httpx
from pydantic import BaseModel, ValidationError

from app.modules.payments.providers.base import Money, ProviderUnavailableError

logger = logging.getLogger(__name__)

TIMEOUT = httpx.Timeout(10.0)
"""A provider waits some 20 seconds for the answer to a notification, and it may take a few requests."""


class ProviderApi:
    """The API of one provider."""

    def __init__(
        self,
        name: str,
        url: str,
        *,
        codes: Callable[[httpx.Response], set[str]],
        trace: str,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        """Remember where the API is; nothing is sent yet.

        Args:
            name: The provider's name for people, for the log.
            url: The address of the API without a path.
            codes: Takes the provider's own codes of a refusal out of its answer, never its text.
            trace: The header with the number by which the provider's support finds a request.
            transport: What carries the requests, for tests.
        """
        self._name = name
        self._url = url
        self._codes = codes
        self._trace = trace
        self._transport = transport
        self._tls = httpx.create_ssl_context()

    async def send(self, method: str, path: str, **request: Any) -> httpx.Response:
        """Send one request and return the answer unless the provider itself is in trouble.

        Args:
            method: The HTTP method.
            path: The path, made only of checked ids.
            **request: What ``httpx`` takes: ``headers``, ``content``, ``json``, ``data``, ``auth``.

        Returns:
            The answer, which may refuse the request.

        Raises:
            ProviderUnavailableError: No answer, a failure of the provider's own, or it is too busy.
        """
        try:
            async with httpx.AsyncClient(
                transport=self._transport, verify=self._tls, timeout=TIMEOUT
            ) as client:
                response = await client.request(method, self._url + path, **request)
        except httpx.HTTPError as exc:
            raise ProviderUnavailableError(f"{self._name} did not answer: {type(exc).__name__}") from None
        if response.status_code == 429 or response.is_server_error:
            raise self.refused(response)
        return response

    def read[M: BaseModel](self, model: type[M], response: httpx.Response) -> M:
        """Return the answer as the model; anything else is no answer."""
        if not response.is_success:
            raise self.refused(response)
        try:
            return model.model_validate_json(response.content)
        except ValidationError as exc:
            strange = ", ".join(".".join(map(str, error["loc"])) or "all of it" for error in exc.errors())
            logger.warning(
                "%s answered %s %s in a way nobody expected: %s",
                self._name,
                response.request.method,
                response.request.url.path,
                strange,
            )
            raise ProviderUnavailableError(f"The answer of {self._name} is not understood") from None

    def refused(self, response: httpx.Response) -> ProviderUnavailableError:
        """Log a refusal for the admin and return the error to raise."""
        logger.warning(
            "%s answered %s to %s %s: %s, request %s",
            self._name,
            response.status_code,
            response.request.method,
            response.request.url.path,
            ", ".join(sorted(self._codes(response))) or "no reason",
            response.headers.get(self._trace),
        )
        return ProviderUnavailableError(f"{self._name} answered {response.status_code}")


def as_text(amount: Money) -> str:
    """Return the amount as providers write it: ``550.00``."""
    return f"{amount.cents // 100}.{amount.cents % 100:02d}"
