"""Control the Minecraft world from Python code that runs in the browser.

The student writes ``import atlantic_school as mc`` (in the browser the prelude does it), then goes
through the module tree: ``mc.world.place(...)``, ``mc.player.message(...)``, or imports names
themselves (``from atlantic_school.world import place``). Every name of the submodules' ``__all__``
is also here, so ``mc.place`` and ``from atlantic_school import *`` work too; McConstructor's
programs use the latter. ``world`` is split by area (``mc.world.blocks``, ``mc.world.entities``,
``mc.world.effects``), and its names are in ``mc.world`` too. Every call is a synchronous request
to ``/api/execute``.

Errors: the student gets and catches those of ``mc.errors`` (``WrongTypeError``,
``OutOfWorldError``, ...). How the module learns of an error from the API and the plugin
(``atlantic_school._errors.MCError``) is internal and not offered here.
"""

from atlantic_school import errors, models, player, utils, world
from atlantic_school.errors import *
from atlantic_school.models import *
from atlantic_school.player import *
from atlantic_school.utils import *
from atlantic_school.world import *

# Built from the submodules' lists, so a new function needs adding in one place only
__all__: list[str] = []
__all__ += errors.__all__
__all__ += models.__all__
__all__ += player.__all__
__all__ += utils.__all__
__all__ += world.__all__
