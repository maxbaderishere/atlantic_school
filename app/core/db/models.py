"""Every table of the school database, from the modules that own them.

Importing this module registers the tables in ``Base.metadata``: ``init_db``
and Alembic's autogenerate need all of them. A module with a new table adds
its ``models`` here.
"""

from app.modules.auth.models import InviteModel, RefreshTokenModel
from app.modules.balance.models import LessonLedgerModel
from app.modules.gallery.models import GalleryEntryModel
from app.modules.payments.models import LessonPackageModel, PaymentModel
from app.modules.plots.models import PlotModel
from app.modules.progress.models import LessonProgressModel
from app.modules.projects.models import ProjectModel
from app.modules.schedule.models import GroupMemberModel, GroupModel, LessonModel, LessonParticipantModel
from app.modules.users.models import UserModel

__all__ = [
    "GalleryEntryModel",
    "GroupMemberModel",
    "GroupModel",
    "InviteModel",
    "LessonLedgerModel",
    "LessonModel",
    "LessonPackageModel",
    "LessonParticipantModel",
    "LessonProgressModel",
    "PaymentModel",
    "PlotModel",
    "ProjectModel",
    "RefreshTokenModel",
    "UserModel",
]
