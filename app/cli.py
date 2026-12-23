"""Command line tools of the API: managing users until the school has an admin page.

Create a user who can sign in to the IDE and to Swagger::

    uv run python -m app.cli create-user --username maks --nick Steve
    docker compose exec api python -m app.cli create-user --username maks --nick Steve

Change a password (signs the user out everywhere)::

    uv run python -m app.cli set-password --username maks

The password is asked without echo; ``--password`` gives it on the command line instead.

Give a user a role (student, teacher or admin; only the CLI gives or takes admin)::

    uv run python -m app.cli set-role --username maks --role teacher

Print single-use invite codes for registration (shown only once)::

    uv run python -m app.cli create-invite --count 5
    docker compose exec api python -m app.cli create-invite --count 5

Send the nicks of all active users to the Minecraft server's whitelist (needed after
``create-user``; registration through the site does it by itself)::

    uv run python -m app.cli sync-whitelist
    docker compose exec api python -m app.cli sync-whitelist
"""

import argparse
import asyncio
import getpass
import sys
from collections.abc import Awaitable, Callable
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import DatabaseSettings, Settings, from_env
from app.core.db.session import create_engine, create_sessionmaker
from app.core.exceptions import AppError, PluginError
from app.infrastructure.mc_client import McClient
from app.modules.auth.invites import InviteService
from app.modules.people.service import PeopleService
from app.modules.users.roles import ROLES
from app.modules.users.service import UserService
from app.modules.users.whitelist import WhitelistSync


def _ask_password(given: str | None) -> str:
    """Return the password from the option, or ask for it twice without echo.

    Raises:
        ValueError: The two typed passwords differ.
    """
    if given is not None:
        return given
    password = getpass.getpass("Password: ")
    if getpass.getpass("Repeat password: ") != password:
        raise ValueError("passwords do not match")
    return password


async def _with_session[T](action: Callable[[AsyncSession], Awaitable[T]]) -> T:
    """Run ``action(session)`` in a session of the configured database."""
    engine = create_engine(from_env(DatabaseSettings).database_url.get_secret_value())
    try:
        async with create_sessionmaker(engine)() as session:
            return await action(session)
    finally:
        await engine.dispose()


def _create_user(args: argparse.Namespace) -> int:
    password = _ask_password(args.password)
    user = asyncio.run(
        _with_session(lambda session: UserService(session).create_user(args.username, password, args.nick)),
    )
    print(f"Created user {user.username} (id {user.id}), Minecraft nick {user.mc_nick}")
    print("Run sync-whitelist to let the new user into Minecraft", file=sys.stderr)
    return 0


def _set_password(args: argparse.Namespace) -> int:
    password = _ask_password(args.password)
    asyncio.run(_with_session(lambda session: UserService(session).set_password(args.username, password)))
    print(f"Password of {args.username} changed; the user is signed out everywhere")
    return 0


def _set_role(args: argparse.Namespace) -> int:
    user = asyncio.run(
        _with_session(lambda session: PeopleService(session).set_role_by_username(args.username, args.role))
    )
    print(f"Role of {user.username} is now {user.role}")
    return 0


def _create_invite(args: argparse.Namespace) -> int:
    codes = asyncio.run(_with_session(lambda session: InviteService(session).create(args.count)))
    for code in codes:
        print(code)
    print(f"Created {len(codes)} invite code(s); they are shown only now", file=sys.stderr)
    return 0


def _plugin_client() -> McClient:
    """Build a client of its own for the plugin (the plugin accepts several sessions)."""
    settings = from_env(Settings)
    return McClient(
        url=settings.plugin_url,
        token=settings.plugin_token.get_secret_value(),
        timeout=settings.plugin_timeout,
    )


async def _push_whitelist() -> dict[str, Any]:
    """Send the whitelist through a short-lived plugin client and return the plugin's answer."""
    engine = create_engine(from_env(DatabaseSettings).database_url.get_secret_value())
    client = _plugin_client()
    try:
        return await WhitelistSync(create_sessionmaker(engine), client).push()
    finally:
        await client.close()
        await engine.dispose()


def _sync_whitelist(args: argparse.Namespace) -> int:
    try:
        data = asyncio.run(_push_whitelist())
    except PluginError as err:
        print(f"error: cannot sync the whitelist: {err}", file=sys.stderr)
        return 1
    print(f"Whitelist synced: {data['nicks']} nick(s), added {data['added']}, removed {data['removed']}")
    return 0


def add_commands(parser: argparse.ArgumentParser):
    """Register account commands and return the group for additional commands."""
    commands = parser.add_subparsers(dest="command", required=True)
    create = commands.add_parser("create-user", help="add a user who can sign in")
    create.add_argument("--username", required=True, help="login, 3-32 of a-z, 0-9, _ . -")
    create.add_argument("--nick", required=True, help="the user's Minecraft nick")
    create.add_argument("--password", help="password; asked without echo if omitted")
    create.set_defaults(run=_create_user)

    reset = commands.add_parser("set-password", help="change a user's password")
    reset.add_argument("--username", required=True)
    reset.add_argument("--password", help="new password; asked without echo if omitted")
    reset.set_defaults(run=_set_password)

    role = commands.add_parser("set-role", help="give a user a role")
    role.add_argument("--username", required=True)
    role.add_argument("--role", required=True, choices=ROLES)
    role.set_defaults(run=_set_role)

    invite = commands.add_parser("create-invite", help="print single-use registration codes")
    invite.add_argument("--count", type=int, default=1, help="how many codes, 1-100 (default 1)")
    invite.set_defaults(run=_create_invite)

    sync = commands.add_parser("sync-whitelist", help="send the school's nicks to the Minecraft whitelist")
    sync.set_defaults(run=_sync_whitelist)

    return commands


def run(parser: argparse.ArgumentParser, argv: list[str] | None) -> int:
    """Dispatch a parsed command and report input errors."""
    args = parser.parse_args(argv)
    try:
        return args.run(args)
    except (ValueError, AppError) as err:
        print(f"error: {err}", file=sys.stderr)
        return 2


def main(argv: list[str] | None = None) -> int:
    """Run the original account management entry point."""
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    add_commands(parser)
    return run(parser, argv)


if __name__ == "__main__":
    sys.exit(main())
