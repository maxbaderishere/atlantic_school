"""Command line tools of the API: managing users until the school has an admin page.

Create a user who can sign in to the IDE and to Swagger::

    uv run python -m app.cli create-user --username maks --nick Steve
    docker compose exec api python -m app.cli create-user --username maks --nick Steve

Change a password (signs the user out everywhere)::

    uv run python -m app.cli set-password --username maks

The password is asked without echo; ``--password`` gives it on the command line instead.

Print single-use invite codes for registration (shown only once)::

    uv run python -m app.cli create-invite --count 5
    docker compose exec api python -m app.cli create-invite --count 5
"""

import argparse
import asyncio
import getpass
import sys
from collections.abc import Awaitable, Callable

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import DatabaseSettings, from_env
from app.db.session import create_engine, create_sessionmaker
from app.services.invites import InviteService
from app.services.users import UserService
from src.exceptions import AppError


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
    return 0


def _set_password(args: argparse.Namespace) -> int:
    password = _ask_password(args.password)
    asyncio.run(_with_session(lambda session: UserService(session).set_password(args.username, password)))
    print(f"Password of {args.username} changed; the user is signed out everywhere")
    return 0


def _create_invite(args: argparse.Namespace) -> int:
    codes = asyncio.run(_with_session(lambda session: InviteService(session).create(args.count)))
    for code in codes:
        print(code)
    print(f"Created {len(codes)} invite code(s); they are shown only now", file=sys.stderr)
    return 0


def main(argv: list[str] | None = None) -> int:
    """Run the command line.

    Args:
        argv: Arguments without the program name; ``sys.argv`` if None.

    Returns:
        The exit code: 0 on success, 2 for invalid input.
    """
    parser = argparse.ArgumentParser(prog="python -m app.cli")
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

    invite = commands.add_parser("create-invite", help="print single-use registration codes")
    invite.add_argument("--count", type=int, default=1, help="how many codes, 1-100 (default 1)")
    invite.set_defaults(run=_create_invite)

    args = parser.parse_args(argv)
    try:
        return args.run(args)
    except (ValueError, AppError) as err:
        print(f"error: {err}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
