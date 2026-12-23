"""Application configuration loaded from the environment."""

from pathlib import Path

from pydantic import Field, PositiveFloat, PositiveInt, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]
"""Root of the repository, used to locate ``pylib/`` and ``web/``."""

MIN_SECRET_LENGTH = 32
"""Shortest JWT secret accepted: HS256 needs a key of at least 256 bits."""


def from_env[S: BaseSettings](settings_class: type[S]) -> S:
    """Load settings whose required fields come only from the environment.

    Type checkers see required fields such as ``plugin_token`` as constructor
    arguments, so ``Settings()`` looks like a call with a missing argument.
    Called through ``type[S]``, it is checked against ``BaseSettings``, which
    takes no required arguments.

    Args:
        settings_class: The settings class to load.

    Returns:
        The settings read from the environment and the .env file.
    """
    return settings_class()


class RedisSettings(BaseSettings):
    """Redis connection settings, independent of Minecraft authentication."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    redis_url: str = "redis://localhost:6379/0"


class Settings(RedisSettings):
    """Application settings read from environment variables and the .env file.

    Attributes:
        plugin_url: WebSocket address of the McIde plugin.
        plugin_token: Token the plugin expects in the ``auth`` action.
        plugin_timeout: Seconds to wait for the connection and each response.
        plugin_reconnect_seconds: Seconds between checks that the plugin
            connection is still open (it is reopened if not).
        redis_url: Address of Redis, which holds the users' command queues.
        queue_retry_after: Seconds a client with a full queue is told to wait.
        plot_reset_timeout: Seconds to wait for the plugin to reset a plot: the
            paste of the whole plot takes longer than a command.
        plot_reset_cooldown: Seconds a student waits between two resets of
            their plot.
    """

    plugin_url: str = "ws://localhost:8765"
    plugin_token: SecretStr
    plugin_timeout: PositiveFloat = 10.0
    plugin_reconnect_seconds: PositiveFloat = 5.0
    queue_retry_after: PositiveInt = 1
    plot_reset_timeout: PositiveFloat = 120.0
    plot_reset_cooldown: PositiveInt = 30


class DatabaseSettings(BaseSettings):
    """Where the school database is.

    Separate from ``Settings``, so Alembic and the command line tools run
    without the plugin settings.

    Attributes:
        database_url: SQLAlchemy URL with an async driver. Required, from
            ``DATABASE_URL``: it holds the database password, so it has no default.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: SecretStr


class AuthSettings(BaseSettings):
    """Settings of sign-in and tokens.

    Separate from ``Settings``, so the command line tools run without the plugin settings.

    Attributes:
        jwt_secret: Key that signs the access tokens (HS256).
        access_token_minutes: Lifetime of an access token; the IDE gets a new one
            with its refresh token, so short is fine.
        refresh_token_days: Lifetime of a refresh token: how long a browser stays
            signed in without use.
        refresh_reuse_grace_seconds: A refresh token used again within this time
            after it was replaced is only refused (two tabs refreshing at once);
            later it counts as stolen and its whole sign-in is revoked.
        cookie_secure: Send the refresh cookie over HTTPS only; turn on once the
            site is served over HTTPS.
        registration_invite_required: ``/api/auth/register`` needs a single-use
            invite code; by default anyone can register.
        login_max_failures: Failed sign-ins of one username before it is locked
            for ``login_lock_seconds``.
        login_lock_seconds: How long the failures are counted and the lock lasts.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    jwt_secret: SecretStr = Field(min_length=MIN_SECRET_LENGTH)
    access_token_minutes: PositiveInt = 15
    refresh_token_days: PositiveInt = 30
    refresh_reuse_grace_seconds: PositiveInt = 30
    cookie_secure: bool = False
    registration_invite_required: bool = False
    login_max_failures: PositiveInt = 10
    login_lock_seconds: PositiveInt = 900


DEFAULT_SITE_URL = "http://localhost:8080"
"""The site of ``docker compose up`` on the developer's own computer."""


class PaymentSettings(BaseSettings):
    """Settings of selling lessons. Without a provider the school takes no payments.

    Attributes:
        site_url: Address of the site without a path: a provider's page sends the payer back to it.
        payments_fake: Offer every method through a provider that takes no money: for development only.
        payments_check_seconds: Seconds between the checks of the payments that wait: a notification
            may be lost.
        mercadopago_access_token: Access Token of the school's application at Mercado Pago.
        mercadopago_webhook_secret: Secret signature of the webhook set up there.
        paypal_client_id: Id of the school's application at PayPal.
        paypal_secret: Its secret.
        paypal_webhook_id: Id of the webhook set up there: notifications are signed for it.
        paypal_sandbox: Use PayPal's sandbox, where money is not real; real payments are turned on
            on purpose.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore", env_ignore_empty=True)

    site_url: str = Field(default=DEFAULT_SITE_URL, pattern=r"^https?://[^/\s]+/?$")
    payments_fake: bool = False
    payments_check_seconds: PositiveFloat = 60.0
    mercadopago_access_token: SecretStr | None = None
    mercadopago_webhook_secret: SecretStr | None = None
    paypal_client_id: SecretStr | None = None
    paypal_secret: SecretStr | None = None
    paypal_webhook_id: SecretStr | None = None
    paypal_sandbox: bool = True


class Limits(BaseSettings):
    """Limits on what students may send, read from the environment and the .env file.

    The plugin reads the same variables (docker compose passes them to both),
    so the API rejects a command before the plugin would refuse it.
    An empty variable means the default.

    Attributes:
        max_message_length: Longest text ``player.message`` accepts.
        max_entity_name_length: Longest mob name ``world.spawn_entity``
            accepts, as in an anvil.
        max_item_count: Most items ``player.give`` and ``world.drop_item``
            hand out in one request.
        max_particles: Most particles ``world.spawn_particle`` shows in one request.
        max_place_many_blocks: Most blocks ``world.place_many`` takes in one list.
        max_entity_radius: Largest ``radius`` of ``world.entity_nearby``, in blocks.
        max_xp_levels: Most experience levels ``player.add_xp`` adds or takes
            away in one request.
        max_effect_seconds: Longest potion effect of ``player.effect``, in seconds.
        max_effect_level: Highest level of a potion effect of ``player.effect``.
        max_queue_size: Most commands of one user waiting or running at once;
            the next one is refused with 429.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore", env_ignore_empty=True)
    max_message_length: PositiveInt = 256
    max_entity_name_length: PositiveInt = 50
    max_item_count: PositiveInt = 64
    max_particles: PositiveInt = 100
    max_place_many_blocks: PositiveInt = 4096
    max_entity_radius: PositiveInt = 32
    max_xp_levels: PositiveInt = 100
    max_effect_seconds: PositiveInt = 300
    max_effect_level: PositiveInt = 5
    max_queue_size: PositiveInt = 8


limits = Limits()
"""Limits loaded once at import: the command schemas are built from them."""
