"""Application configuration loaded from the environment."""

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings read from environment variables and the .env file."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    rcon_host: str = "localhost"
    rcon_port: int = 25575
    rcon_password: SecretStr
