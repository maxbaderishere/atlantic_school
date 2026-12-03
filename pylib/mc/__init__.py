"""Control the Minecraft world from Python code that runs in the browser.

The prelude runs ``import mc`` and ``from mc import *``, so the student writes no imports
and sees every name in ``__all__``, ``MCError`` included, to catch it. Every call is a synchronous request to ``/api/execute``.
"""

from mc import errors, models, player, utils, world
from mc.errors import *
from mc.models import *
from mc.player import *
from mc.utils import *
from mc.world import *

# Built from the submodules' lists, so a new function needs adding in one place only
__all__: list[str] = []
__all__ += errors.__all__
__all__ += models.__all__
__all__ += player.__all__
__all__ += utils.__all__
__all__ += world.__all__
