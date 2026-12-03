"""Application configuration loaded from the environment."""

from pydantic import SecretStr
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
