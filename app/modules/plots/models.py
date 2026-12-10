"""Table of the plots."""

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base


class PlotModel(Base):
    """A plot: the square of the plots world that belongs to one user.

    World coordinates are not stored: Core computes them from the cell.

    Attributes:
        id: Primary key.
        user_id: Whose plot it is; a user has at most one.
        world: Name of the world the plot is in.
        gx: Cell column in the plot grid.
        gz: Cell row in the plot grid.
        created_at: When the plot was assigned.
    """

    __tablename__ = "plots"
    __table_args__ = (UniqueConstraint("world", "gx", "gz"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    world: Mapped[str] = mapped_column(String(32))
    gx: Mapped[int]
    gz: Mapped[int]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
