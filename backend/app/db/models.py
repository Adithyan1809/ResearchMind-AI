# backend/app/db/models.py — SQLAlchemy ORM Table Definitions
# =============================================================
#
# New concept: ORM (Object-Relational Mapper)
# ─────────────────────────────────────────────
# Instead of writing raw SQL like:
#   CREATE TABLE reports (id UUID PRIMARY KEY, query TEXT, ...)
#   SELECT * FROM reports ORDER BY created_at DESC
#
# We define Python CLASSES. SQLAlchemy translates them to SQL automatically.
# This means:
#   - Python type hints = column definitions
#   - Class instances = rows
#   - No raw SQL strings (less risk of SQL injection, better autocomplete)
#
# The tradeoff: you learn SQLAlchemy's API on top of SQL.
# Once you know it, you rarely write raw SQL again.

import uuid
from datetime import datetime, timezone
from sqlalchemy import String, Integer, Text, DateTime
from sqlalchemy.orm import Mapped, mapped_column
from app.db.database import Base


class Report(Base):
    """
    Represents one AI-generated research report saved by the user.

    `__tablename__` — maps this class to the "reports" table in PostgreSQL.
    `Mapped[type]` — modern SQLAlchemy 2.0 type annotation for columns.
    `mapped_column(...)` — declares column options (primary_key, index, etc.)
    """
    __tablename__ = "reports"

    # UUID primary key — better than serial integers for distributed systems.
    # default=uuid.uuid4 means Python generates the ID (not the DB).
    # This lets us know the ID before the INSERT completes.
    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )

    # The user's original search query
    query: Mapped[str] = mapped_column(Text, nullable=False)

    # The full Markdown text of the generated report
    content: Mapped[str] = mapped_column(Text, nullable=False)

    # How many papers were used to generate this report
    paper_count: Mapped[int] = mapped_column(Integer, default=0)

    # index=True → PostgreSQL creates an index on this column,
    # making ORDER BY created_at DESC very fast
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )

    def to_dict(self) -> dict:
        """
        Convert this ORM object to a plain Python dict.
        FastAPI can't serialize SQLAlchemy objects directly — we convert first.
        This is similar to a .toJSON() method in JavaScript.
        """
        return {
            "id":          self.id,
            "query":       self.query,
            "content":     self.content,
            "paper_count": self.paper_count,
            "created_at":  self.created_at.isoformat(),
        }
