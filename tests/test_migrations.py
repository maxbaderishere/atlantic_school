"""Alembic migrations build the same schema as the models, and can be undone."""

from pathlib import Path

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, inspect, text

from app.core.db.base import Base
from tests.test_payments import STARTING_PACKAGES

ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture
def alembic_config(tmp_path: Path) -> tuple[Config, str]:
    db = tmp_path / "migrations.db"
    config = Config(str(ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(ROOT / "migrations"))
    config.set_main_option("sqlalchemy.url", f"sqlite+aiosqlite:///{db.as_posix()}")
    return config, f"sqlite:///{db.as_posix()}"


def test_upgrade_matches_the_models(alembic_config: tuple[Config, str]) -> None:
    config, sync_url = alembic_config
    command.upgrade(config, "head")

    engine = create_engine(sync_url)
    try:
        with engine.connect() as connection:
            diff = compare_metadata(MigrationContext.configure(connection), Base.metadata)
    finally:
        engine.dispose()

    assert diff == [], "models changed without a migration: run alembic revision --autogenerate"


def test_downgrade_removes_everything(alembic_config: tuple[Config, str]) -> None:
    config, sync_url = alembic_config
    command.upgrade(config, "head")
    command.downgrade(config, "base")

    engine = create_engine(sync_url)
    try:
        assert set(inspect(engine).get_table_names()) == {"alembic_version"}
    finally:
        engine.dispose()


def test_users_from_before_public_ids_get_their_own(alembic_config: tuple[Config, str]) -> None:
    config, sync_url = alembic_config
    command.upgrade(config, "6cd648f96eec")
    engine = create_engine(sync_url)
    try:
        with engine.begin() as connection:
            for name, nick in (("maks", "Steve"), ("alex", "Alex")):
                connection.execute(
                    text(
                        "INSERT INTO users (username, password_hash, mc_nick, is_active) VALUES (:u, 'x', :n, 1)"
                    ),
                    {"u": name, "n": nick},
                )

        command.upgrade(config, "head")

        with engine.connect() as connection:
            public_ids = connection.execute(text("SELECT public_id FROM users")).scalars().all()
    finally:
        engine.dispose()

    assert len(public_ids) == 2
    assert None not in public_ids
    assert public_ids[0] != public_ids[1]


def test_eight_packages_are_on_sale_after_the_migration(alembic_config: tuple[Config, str]) -> None:
    config, sync_url = alembic_config
    command.upgrade(config, "head")
    engine = create_engine(sync_url)
    try:
        with engine.connect() as connection:
            packages = connection.execute(
                text(
                    "SELECT lesson_kind, lessons, label, price_cents FROM lesson_packages"
                    " WHERE is_active AND currency = 'BRL' ORDER BY position"
                )
            ).all()
    finally:
        engine.dispose()

    assert [tuple(row) for row in packages] == STARTING_PACKAGES


@pytest.mark.xfail(strict=True, reason="CF1")
def test_the_payments_migration_can_be_undone_and_done_again_after_a_purchase(
    alembic_config: tuple[Config, str],
) -> None:
    config, sync_url = alembic_config
    command.upgrade(config, "d4b8e62f9c31")
    engine = create_engine(sync_url)
    try:
        with engine.begin() as connection:
            for statement in (
                (
                    "INSERT INTO users (id, username, password_hash, mc_nick, is_active, public_id)"
                    " VALUES (1, 'bob', 'x', 'Bob', 1, '1d6f0a527c3e4b8a9f215e0c4d3b2a19')"
                ),
                (
                    "INSERT INTO payments (id, public_id, student_id, package_id, lesson_kind, lessons, label,"
                    " amount_cents, currency, method, provider, idempotency_key, status, created_at)"
                    " VALUES (7, '2d6f0a527c3e4b8a9f215e0c4d3b2a19', 1, 1, 'group', 1, 'lessons', 6000, 'BRL',"
                    " 'pix', 'fake', 'a-key-of-bob', 'paid', '2026-12-23')"
                ),
                (
                    "INSERT INTO lesson_ledger (student_id, lesson_kind, amount, kind, payment_id)"
                    " VALUES (1, 'group', 1, 'purchase', 7)"
                ),
            ):
                connection.execute(text(statement))

        command.downgrade(config, "c3a7d51e8b20")
        command.upgrade(config, "head")

        with engine.connect() as connection:
            rows = connection.execute(text("SELECT amount, kind, payment_id FROM lesson_ledger")).all()
    finally:
        engine.dispose()

    assert [tuple(row) for row in rows] == [(1, "purchase", None)]
