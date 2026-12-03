"""Application configuration loaded from the environment."""

from pydantic import PositiveInt, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings read from environment variables and the .env file.

    Attributes:
        plugin_url: WebSocket address of the CodingSchoolBridge plugin.
        plugin_token: Token the plugin expects in the ``auth`` action.
        plugin_timeout: Seconds to wait for the connection and each response.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    plugin_url: str = "ws://localhost:8765"
    plugin_token: SecretStr
    plugin_timeout: float = 5.0


class Limits(BaseSettings):
    """Limits on what students may send, read from the environment and the .env file.

    The plugin reads the same variables (docker compose passes them to both),
    so the API rejects a command with 422 before the plugin would refuse it.
    An empty variable means the default.

    Attributes:
        max_message_length: Longest text ``player.message`` accepts.
        max_entity_name_length: Longest mob name ``world.spawn_entity``
            accepts, as in an anvil.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore", env_ignore_empty=True)

    max_message_length: PositiveInt = 256
    max_entity_name_length: PositiveInt = 50


limits = Limits()
"""Limits loaded once at import: the command schemas are built from them."""
