"""Groups and their members in the database."""

from collections import defaultdict
from collections.abc import Iterable

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.balance.models import LessonKind
from app.modules.schedule.models import GroupMemberModel, GroupModel


class GroupRepository:
    """Reads and writes groups and members. Never commits."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session

    async def get(self, group_id: int, teacher_id: int | None = None) -> GroupModel | None:
        """Return the group with this id, or None; with ``teacher_id`` only if that teacher teaches it.

        The row is read afresh: what other requests committed since the session loaded it counts.
        """
        query = select(GroupModel).where(GroupModel.id == group_id).execution_options(populate_existing=True)
        if teacher_id is not None:
            query = query.where(GroupModel.teacher_id == teacher_id)
        return (await self._session.execute(query)).scalar_one_or_none()

    async def get_many(self, group_ids: Iterable[int]) -> list[GroupModel]:
        """Return the groups with these ids that exist."""
        ids = set(group_ids)
        if not ids:
            return []
        query = select(GroupModel).where(GroupModel.id.in_(ids)).execution_options(populate_existing=True)
        return list((await self._session.execute(query)).scalars().all())

    async def find(self, teacher_id: int | None = None) -> list[GroupModel]:
        """Return all groups, or those of one teacher, by name."""
        query = select(GroupModel).order_by(GroupModel.name)
        if teacher_id is not None:
            query = query.where(GroupModel.teacher_id == teacher_id)
        return list((await self._session.execute(query)).scalars().all())

    async def add(self, name: str, teacher_id: int, kind: LessonKind) -> GroupModel:
        """Add a group; the unique name is checked by the database when the session flushes."""
        group = GroupModel(name=name, teacher_id=teacher_id, kind=kind)
        self._session.add(group)
        await self._session.flush()
        return group

    async def delete(self, group: GroupModel) -> None:
        """Delete the group and its member rows."""
        await self._session.execute(delete(GroupMemberModel).where(GroupMemberModel.group_id == group.id))
        await self._session.delete(group)
        await self._session.flush()

    async def members_of(self, group_ids: list[int]) -> dict[int, list[int]]:
        """Return the student ids of each of the groups."""
        members: dict[int, list[int]] = defaultdict(list)
        if group_ids:
            rows = await self._session.execute(
                select(GroupMemberModel.group_id, GroupMemberModel.student_id).where(
                    GroupMemberModel.group_id.in_(group_ids)
                ),
            )
            for group_id, student_id in rows.all():
                members[group_id].append(student_id)
        return members

    async def set_members(self, group_id: int, student_ids: set[int]) -> None:
        """Make these students the group's members; those who stay keep their join date."""
        current_ids = set((await self.members_of([group_id]))[group_id])
        gone = current_ids - student_ids
        if gone:
            await self._session.execute(
                delete(GroupMemberModel).where(
                    GroupMemberModel.group_id == group_id, GroupMemberModel.student_id.in_(gone)
                ),
            )
        self._session.add_all(
            GroupMemberModel(group_id=group_id, student_id=s) for s in student_ids - current_ids
        )
        await self._session.flush()

    async def names_taught_by(self, user_id: int) -> list[str]:
        """Return the names of the groups this user teaches, sorted."""
        result = await self._session.execute(
            select(GroupModel.name).where(GroupModel.teacher_id == user_id).order_by(GroupModel.name),
        )
        return list(result.scalars().all())

    async def names_with_member(self, user_id: int) -> list[str]:
        """Return the names of the groups this user is a member of, sorted."""
        result = await self._session.execute(
            select(GroupModel.name)
            .join(GroupMemberModel, GroupMemberModel.group_id == GroupModel.id)
            .where(GroupMemberModel.student_id == user_id)
            .order_by(GroupModel.name),
        )
        return list(result.scalars().all())
