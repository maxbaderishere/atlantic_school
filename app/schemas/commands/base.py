from pydantic import BaseModel


class BaseCommand(BaseModel):
    type: str

class CommandResult(BaseModel):
    ok: bool
    data: dict | None = None
    error: str | None = None