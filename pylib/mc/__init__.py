"""Control the Minecraft world from Python code that runs in the browser.

The prelude runs ``import mc`` only, so the student goes through the module tree:
``mc.world.place(...)``, ``mc.player.message(...)``, or imports names themselves
(``from mc.world import place``). Every name of the submodules' ``__all__`` is also here, so
``mc.place`` and ``from mc import *`` work too; McConstructor's programs use the latter.
Every call is a synchronous request to ``/api/execute``.

Errors: the student gets and catches those of ``mc.errors`` (``WrongTypeError``,
``OutOfWorldError``, ...). How the module learns of an error from the API and the plugin
(``mc._errors.MCError``) is internal and not offered here.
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
