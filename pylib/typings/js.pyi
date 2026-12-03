# Editor stub: in Pyodide ``js`` is a proxy to the worker's globalThis, so any name imports.
from typing import Any

def __getattr__(name: str) -> Any: ...
