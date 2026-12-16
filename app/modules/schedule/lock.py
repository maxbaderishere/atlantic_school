"""The one lock that serialises every write the schedule's checks depend on."""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession


class ScheduleLock:
    """A database-wide lock for the length of one transaction.

    Overlap, role and membership checks read rows and then write; two requests could both pass
    their checks and then both write. Taking this lock before the checks makes them take turns.
    Only PostgreSQL has it (``pg_advisory_xact_lock``, released at commit or rollback); SQLite,
    which the tests use, runs one writer at a time anyway.

    After the lock is taken, read the rows again: objects the session loaded earlier may be stale.
    """

    KEY = 7_315_204_911
    """The advisory lock's number: the same for every schedule write."""

    @staticmethod
    async def acquire(session: AsyncSession) -> None:
        """Wait for the lock and hold it until the session's transaction ends."""
        if session.get_bind().dialect.name == "postgresql":
            await session.execute(select(func.pg_advisory_xact_lock(ScheduleLock.KEY)))
