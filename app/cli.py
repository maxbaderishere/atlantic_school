"""Command line tools of the API.

Issue an IDE access token for a user and print the link that signs the IDE in::

    uv run python -m app.cli token --user-id 1 --nick Steve
    uv run python -m app.cli token --user-id 1 --nick Steve --days 7 --base-url http://192.168.1.5:8000

Until the school database exists, this is how a user gets into the IDE.
"""

import argparse
import sys
from datetime import timedelta

from app.auth.tokens import TokenService, User
from app.config import AuthSettings


def _token(args: argparse.Namespace) -> int:
    """Print a token and the IDE link for it.

    Args:
        args: Parsed arguments of the ``token`` command.

    Returns:
        The exit code.
    """
    try:
        user = User(id=args.user_id, nick=args.nick)
    except ValueError as err:
        print(f"error: {err}", file=sys.stderr)
        return 2

    settings = AuthSettings()
    days = args.days or settings.token_days
    token = TokenService(settings.jwt_secret.get_secret_value()).issue(user, timedelta(days=days))
    print(f"Token for {user.nick} (user {user.id}), valid {days} days:")
    print(token)
    print()
    print("IDE link (the IDE keeps the token and removes it from the address):")
    print(f"{args.base_url.rstrip('/')}/#token={token}")
    return 0


def main(argv: list[str] | None = None) -> int:
    """Run the command line.

    Args:
        argv: Arguments without the program name; ``sys.argv`` if None.

    Returns:
        The exit code.
    """
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    commands = parser.add_subparsers(dest="command", required=True)

    token = commands.add_parser("token", help="issue an IDE access token")
    token.add_argument("--user-id", required=True, help="stable id of the user")
    token.add_argument("--nick", required=True, help="the user's Minecraft nick")
    token.add_argument("--days", type=int, help="lifetime in days (default: TOKEN_DAYS, 30)")
    token.add_argument("--base-url", default="http://localhost:8000", help="address of the IDE")
    token.set_defaults(run=_token)

    args = parser.parse_args(argv)
    return args.run(args)


if __name__ == "__main__":
    sys.exit(main())
