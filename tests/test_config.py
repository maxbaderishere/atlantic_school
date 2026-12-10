"""Settings that hold secrets come only from the environment."""

import pytest
from pydantic import ValidationError

from app.core.config import AuthSettings, DatabaseSettings

URL = "postgresql+asyncpg://mcide:s3cret@localhost:5432/mcide"


def test_the_database_url_has_no_default(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DATABASE_URL", raising=False)

    with pytest.raises(ValidationError, match="database_url"):
        DatabaseSettings(_env_file=None)  # type: ignore[call-arg]


def test_the_database_password_stays_out_of_logs(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATABASE_URL", URL)

    settings = DatabaseSettings(_env_file=None)  # type: ignore[call-arg]

    assert settings.database_url.get_secret_value() == URL
    assert "s3cret" not in repr(settings)


def test_registration_needs_an_invite_by_default(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("REGISTRATION_INVITE_REQUIRED", raising=False)

    settings = AuthSettings(jwt_secret="x" * 32, _env_file=None)  # type: ignore[call-arg]

    assert settings.registration_invite_required is True
