# backend/app/services/reports.py — Report Persistence Service
# =============================================================
#
# This file contains all the database operations for reports.
# Keeping DB logic here (not in main.py) follows the same
# separation-of-concerns principle as our papers.py / gemini.py services.
#
# SQLAlchemy query API (new for you):
# ─────────────────────────────────────
# session.add(obj)         → INSERT (staged, not sent yet)
# await session.flush()    → sends SQL but doesn't commit
# await session.commit()   → commits the transaction
# session.execute(stmt)    → run a SELECT or other statement
# select(Model)            → builds a SELECT * FROM table query
# .order_by(col.desc())   → ORDER BY col DESC
# .limit(n)               → LIMIT n
# result.scalars().all()  → fetch all rows as Python objects

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.db.models import Report
from app.core.logging_config import logger


async def save_report(
    session: AsyncSession,
    query: str,
    content: str,
    paper_count: int,
) -> Report:
    """
    INSERT a new report into the database and return the saved object.

    We don't call commit() here — the get_db() dependency does that
    automatically after the route function finishes. This keeps
    each route's work in one atomic transaction.
    """
    report = Report(
        query=query,
        content=content,
        paper_count=paper_count,
    )
    session.add(report)     # Stage the INSERT
    await session.flush()   # Send SQL to DB, get the generated ID back
    await session.refresh(report) # Reload from DB to get server-set values

    logger.info(f"Report saved | ID: {report.id} | Query: {query}")
    return report


async def get_all_reports(session: AsyncSession, limit: int = 50) -> list[Report]:
    """
    SELECT the most recent reports, newest first.

    select(Report) → SELECT * FROM reports
    .order_by(...)  → ORDER BY created_at DESC
    .limit(limit)   → LIMIT 50
    result.scalars().all() → convert result to a Python list of Report objects
    """
    stmt = (
        select(Report)
        .order_by(Report.created_at.desc())
        .limit(limit)
    )
    result = await session.execute(stmt)
    return result.scalars().all()


async def get_report_by_id(session: AsyncSession, report_id: str) -> Report | None:
    """
    SELECT a single report by its UUID primary key.
    Returns None if not found (the route will return a 404).
    """
    stmt = select(Report).where(Report.id == report_id)
    result = await session.execute(stmt)
    return result.scalar_one_or_none()


async def delete_report(session: AsyncSession, report_id: str) -> bool:
    """
    DELETE a report by ID. Returns True if deleted, False if not found.
    """
    report = await get_report_by_id(session, report_id)
    if not report:
        return False
    await session.delete(report)
    logger.info(f"Report deleted | ID: {report_id}")
    return True
