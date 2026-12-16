"""FastAPI dependencies of the people module."""

from typing import Annotated

from fastapi import Depends

from app.core.dependencies import DbDep
from app.modules.people.service import PeopleService


def get_people_service(session: DbDep) -> PeopleService:
    """Return the people service of the request's session."""
    return PeopleService(session)


PeopleServiceDep = Annotated[PeopleService, Depends(get_people_service)]
