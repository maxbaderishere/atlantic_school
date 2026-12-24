"""IDE access tokens."""

from datetime import UTC, datetime, timedelta

import jwt
import pytest
from jwt.utils import base64url_encode

from app.core.exceptions import AuthenticationError
from app.modules.auth.tokens import ALGORITHM, TokenService, User
from tests.conftest import SECRET

PUBLIC_ID = "c0ffee00-1234-4abc-8def-0123456789ab"


def test_a_token_names_its_user(tokens: TokenService) -> None:
    user = User(id="42", nick="Steve_2", public_id=PUBLIC_ID)

    assert tokens.verify(tokens.issue(user, timedelta(minutes=5))) == user


def test_an_expired_token_is_refused(tokens: TokenService) -> None:
    token = tokens.issue(
        User(id="1", nick="Steve", public_id=PUBLIC_ID),
        timedelta(minutes=5),
        now=datetime.now(UTC) - timedelta(hours=1),
    )

    with pytest.raises(AuthenticationError, match="expired"):
        tokens.verify(token)


def test_a_changed_token_is_refused(tokens: TokenService) -> None:
    token = tokens.issue(User(id="1", nick="Steve", public_id=PUBLIC_ID), timedelta(minutes=5))
    header, _payload, signature = token.split(".")
    forged_payload = base64url_encode(b'{"sub":"1","nick":"Admin","exp":9999999999}').decode()

    with pytest.raises(AuthenticationError):
        tokens.verify(f"{header}.{forged_payload}.{signature}")


def test_an_unsigned_token_is_refused(tokens: TokenService) -> None:
    token = jwt.encode(
        {"sub": "1", "nick": "Steve", "exp": datetime.now(UTC) + timedelta(hours=1)},
        key=None,
        algorithm="none",
    )

    with pytest.raises(AuthenticationError):
        tokens.verify(token)


@pytest.mark.parametrize(
    "claims",
    [
        {"sub": "1", "pid": PUBLIC_ID, "exp": 9999999999},  # no nick
        {"nick": "Steve", "pid": PUBLIC_ID, "exp": 9999999999},  # no user
        {"sub": "1", "nick": "Steve", "pid": PUBLIC_ID},  # no expiry
        {"sub": "1", "nick": "bad nick!", "pid": PUBLIC_ID, "exp": 9999999999},  # not a Minecraft nick
        {"sub": "", "nick": "Steve", "pid": PUBLIC_ID, "exp": 9999999999},  # empty user id
        {"sub": "1", "nick": "Steve", "exp": 9999999999},  # issued before public ids
        {"sub": "1", "nick": "Steve", "pid": "", "exp": 9999999999},  # empty public id
    ],
)
def test_a_token_must_name_a_valid_user(tokens: TokenService, claims: dict) -> None:
    token = jwt.encode({"type": "access", **claims}, SECRET, algorithm=ALGORITHM)

    with pytest.raises(AuthenticationError):
        tokens.verify(token)


@pytest.mark.parametrize("token_type", [None, "refresh", "ACCESS"])
def test_only_access_tokens_are_accepted(tokens: TokenService, token_type: str | None) -> None:
    claims = {"sub": "1", "nick": "Steve", "pid": PUBLIC_ID, "exp": 9999999999}
    if token_type is not None:
        claims["type"] = token_type
    token = jwt.encode(claims, SECRET, algorithm=ALGORITHM)

    with pytest.raises(AuthenticationError):
        tokens.verify(token)


@pytest.mark.parametrize("nick", ["ab", "a" * 17, "has space", "кириллица", "semi;colon"])
def test_a_user_needs_a_minecraft_nick(nick: str) -> None:
    with pytest.raises(ValueError, match="Minecraft nick"):
        User(id="1", nick=nick, public_id=PUBLIC_ID)
