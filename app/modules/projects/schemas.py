"""Bodies of the project endpoints.

A project's ``data`` is an envelope with ``format`` and ``version``: the format is the
project's language, the version belongs to the page, which upgrades older data when it
opens it. The API checks the envelope and the size, not what is inside: it does not know
the blocks of McConstructor, and a Python project may hold code that does not run yet.
"""

import json
import re
import sys
from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    PositiveInt,
    StringConstraints,
    field_validator,
    model_validator,
)

ProjectLanguage = Literal["python", "mcconstructor"]

MAX_PROJECT_BYTES = 512 * 1024
"""Largest ``data`` of a project, as compact JSON in UTF-8."""

MAX_PROJECT_FILES = 20
"""Most files in a Python project."""

ENTRY_FILE = "main.py"
"""The file a Python project runs; every Python project has it."""

MAX_FILE_BYTES = 100 * 1024
"""Largest text of one file of a Python project, in UTF-8."""

FILE_NAME_PATTERN = re.compile(r"[A-Za-z_][A-Za-z0-9_]{0,31}\.py")
"""A module the program can import: a Python identifier with ``.py``."""

RESERVED_MODULES: frozenset[str] = frozenset(sys.stdlib_module_names) | {
    "__main__",
    "atlantic_school",
    "mc",
    "js",
    "pyodide",
    "pyodide_js",
    "micropip",
}
"""Modules a file must not be named after: it would hide them from ``import``.

The standard library of the API's Python, the same version as Pyodide's, and the
modules the worker itself imports.
"""

NAME_PATTERN = r"^[^\x00-\x1f\x7f]+$"
"""A project name: any printable characters."""

ProjectName = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=64, pattern=NAME_PATTERN),
]


def _check_files(files: dict[str, str]) -> dict[str, str]:
    for name, text in files.items():
        if not FILE_NAME_PATTERN.fullmatch(name):
            raise ValueError(f"'{name}' is not a file name like main.py")
        if name.removesuffix(".py") in RESERVED_MODULES:
            raise ValueError(f"'{name}' would hide Python's own module {name.removesuffix('.py')}")
        if len(text.encode()) > MAX_FILE_BYTES:
            raise ValueError(f"'{name}' is too large: at most {MAX_FILE_BYTES} bytes")
    if ENTRY_FILE not in files:
        raise ValueError(f"a Python project needs {ENTRY_FILE}")
    return files


class PythonProjectData(BaseModel):
    """Python files of a project.

    Attributes:
        format: Always ``python``.
        version: Version of the format, set by the page.
        files: File name -> text; ``main.py`` is the one that runs.
    """

    model_config = ConfigDict(extra="forbid")

    format: Literal["python"]
    version: PositiveInt
    files: Annotated[
        dict[str, str],
        Field(min_length=1, max_length=MAX_PROJECT_FILES),
        AfterValidator(_check_files),
    ]


class McConstructorProjectData(BaseModel):
    """McConstructor blocks of a project. The Python of the blocks is not stored:
    the page generates it again, so it follows the current generators and language.

    Attributes:
        format: Always ``mcconstructor``.
        version: Version of the format, set by the page.
        workspace: ``Blockly.serialization.workspaces.save()`` of the workspace: block
            types, field values and variable names, the same in every interface language.
    """

    model_config = ConfigDict(extra="forbid")

    format: Literal["mcconstructor"]
    version: PositiveInt
    workspace: dict[str, Any]


ProjectData = Annotated[PythonProjectData | McConstructorProjectData, Field(discriminator="format")]


def _check_size(data: PythonProjectData | McConstructorProjectData) -> None:
    size = len(json.dumps(data.model_dump(), ensure_ascii=False, separators=(",", ":")).encode())
    if size > MAX_PROJECT_BYTES:
        raise ValueError(f"the project is too large: {size} bytes, at most {MAX_PROJECT_BYTES}")


class ProjectCreate(BaseModel):
    """A new project; its language is the format of its data.

    Attributes:
        name: Name of the project, 1-64 printable characters, spaces around removed.
        data: The program.
    """

    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [
                {
                    "name": "Мой дом",
                    "data": {"format": "python", "version": 1, "files": {"main.py": "print('Hello')\n"}},
                }
            ],
        },
    )

    name: ProjectName
    data: ProjectData

    @field_validator("data")
    @classmethod
    def _limit_size(
        cls, data: PythonProjectData | McConstructorProjectData
    ) -> PythonProjectData | McConstructorProjectData:
        _check_size(data)
        return data


class ProjectUpdate(BaseModel):
    """Changes to a project: a new name, new data, or both.

    Attributes:
        name: New name, if it changes.
        data: New program, if it changes; of the project's language.
        revision: The project's ``revision`` the new data was made from; needed with
            ``data``. When the project has changed since, the data is refused with 409.
    """

    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [
                {"name": "Большой дом"},
                {
                    "data": {"format": "python", "version": 1, "files": {"main.py": "print('Hello')\n"}},
                    "revision": 3,
                },
            ],
        },
    )

    name: ProjectName | None = None
    data: ProjectData | None = None
    revision: PositiveInt | None = None

    @field_validator("data")
    @classmethod
    def _limit_size(
        cls,
        data: PythonProjectData | McConstructorProjectData | None,
    ) -> PythonProjectData | McConstructorProjectData | None:
        if data is not None:
            _check_size(data)
        return data

    @model_validator(mode="after")
    def _something_changes(self) -> ProjectUpdate:
        if self.name is None and self.data is None:
            raise ValueError("give a new name, new data or both")
        if self.data is not None and self.revision is None:
            raise ValueError("give the revision the new data was made from")
        return self


class ProjectSummary(BaseModel):
    """A project in the list, without its data.

    Attributes:
        id: Project id.
        name: Name of the project.
        language: ``python`` or ``mcconstructor``.
        created_at: When it was created.
        updated_at: When it last changed.
        revision: 1 when created, one more after each change; sent back with new data.
    """

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    language: ProjectLanguage
    created_at: datetime
    updated_at: datetime
    revision: int


class Project(ProjectSummary):
    """A project with its data.

    Attributes:
        data: The program, as it was saved: the page upgrades an older ``version``.
    """

    data: dict[str, Any]


class PythonProjectRules(BaseModel):
    """What the API accepts in the files of a Python project, for the IDE to check first.

    Attributes:
        entry_file: The file that runs; it cannot be deleted or renamed.
        file_name_pattern: Regular expression a whole file name matches.
        reserved_modules: Names a file cannot have without ``.py``, sorted.
        max_files: Most files in a project.
        max_file_bytes: Largest text of one file, in UTF-8.
        max_project_bytes: Largest data of a project, as compact JSON in UTF-8.
    """

    entry_file: str = ENTRY_FILE
    file_name_pattern: str = FILE_NAME_PATTERN.pattern
    reserved_modules: list[str] = Field(default_factory=lambda: sorted(RESERVED_MODULES))
    max_files: int = MAX_PROJECT_FILES
    max_file_bytes: int = MAX_FILE_BYTES
    max_project_bytes: int = MAX_PROJECT_BYTES
