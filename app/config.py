"""Application configuration loaded from the environment."""

from pydantic import Field, PositiveFloat, PositiveInt, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

MIN_SECRET_LENGTH = 32
"""Shortest JWT secret accepted: HS256 needs a key of at least 256 bits."""


class Settings(BaseSettings):
    """Application settings read from environment variables and the .env file.

    Attributes:
        plugin_url: WebSocket address of the McIde plugin.
        plugin_token: Token the plugin expects in the ``auth`` action.
        plugin_timeout: Seconds to wait for the connection and each response.
        redis_url: Address of Redis, which holds the users' command queues.
        queue_retry_after: Seconds a client with a full queue is told to wait.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    plugin_url: str = "ws://localhost:8765"
    plugin_token: SecretStr
    plugin_timeout: PositiveFloat = 10.0
    redis_url: str = "redis://localhost:6379/0"
    queue_retry_after: PositiveInt = 1


class DatabaseSettings(BaseSettings):
    """Where the school database is.

    Separate from ``Settings``, so Alembic and the command line tools run
    without the plugin settings.

    Attributes:
        database_url: SQLAlchemy URL with an async driver.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str


class AuthSettings(BaseSettings):
    """Settings of the IDE access tokens.

    Separate from ``Settings``, so the token tool runs without the plugin settings.

    Attributes:
        jwt_secret: Key that signs the tokens (HS256).
        token_days: Lifetime of a new token, in days.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    jwt_secret: SecretStr = Field(min_length=MIN_SECRET_LENGTH)
    token_days: PositiveInt = 30


class Limits(BaseSettings):
    """Limits on what students may send, read from the environment and the .env file.

    The plugin reads the same variables (docker compose passes them to both),
    so the API rejects a command before the plugin would refuse it.
    An empty variable means the default.

    Attributes:
        max_message_length: Longest text ``player.message`` accepts.
        max_entity_name_length: Longest mob name ``world.spawn_entity``
            accepts, as in an anvil.
        max_queue_size: Most commands of one user waiting or running at once;
            the next one is refused with 429.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore", env_ignore_empty=True)

    max_message_length: PositiveInt = 256
    max_entity_name_length: PositiveInt = 50
    max_queue_size: PositiveInt = 8


limits = Limits()
"""Limits loaded once at import: the command schemas are built from them."""
