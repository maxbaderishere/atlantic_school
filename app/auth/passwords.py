"""Password hashing with Argon2id."""

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

MIN_PASSWORD_LENGTH = 6
"""Shortest password accepted; the users are children, the lock on failures guards the rest."""

MAX_PASSWORD_LENGTH = 128
"""Longest password accepted, so nobody makes the server hash megabytes."""

_hasher = PasswordHasher()

_DUMMY_HASH = _hasher.hash("password used only to spend the time of a real check")
"""Checked when the username does not exist, so the answer takes as long as for a real user."""


def hash_password(password: str) -> str:
    """Hash a password for storage.

    Args:
        password: The plain password.

    Returns:
        The Argon2id hash with its parameters and salt.
    """
    return _hasher.hash(password)


def verify_password(password_hash: str | None, password: str) -> bool:
    """Check a password against a stored hash.

    Args:
        password_hash: The stored hash, or None when there is no such user;
            a dummy hash is checked then, so both cases take the same time.
        password: The password the user typed.

    Returns:
        True when the password matches a real hash.
    """
    try:
        _hasher.verify(password_hash or _DUMMY_HASH, password)
    except (VerificationError, InvalidHashError):
        return False
    return password_hash is not None


def needs_rehash(password_hash: str) -> bool:
    """Whether the hash was made with older parameters and should be redone at sign-in."""
    return _hasher.check_needs_rehash(password_hash)
