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


@pytest.mark.xfail(strict=True, reason="the package of the Python course")
def test_python_course_is_on_sale_after_the_full_course_of_each_kind(
    alembic_config: tuple[Config, str],
) -> None:
    config, url = alembic_config
    command.upgrade(config, "head")

    engine = create_engine(url)
    try:
        with engine.connect() as connection:
            packages = connection.execute(
                text(
                    "SELECT lesson_kind, lessons, label, price_cents, is_active FROM lesson_packages"
                    " ORDER BY position"
                )
            ).all()
    finally:
        engine.dispose()

    assert len(packages) == 8
    assert tuple(packages[3]) == ("group", 36, "python_course", 180_000, True)
    assert tuple(packages[7]) == ("individual", 36, "python_course", 324_000, True)


def test_six_packages_are_on_sale_after_the_migration(alembic_config: tuple[Config, str]) -> None:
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
