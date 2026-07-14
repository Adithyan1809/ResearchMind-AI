# backend/app/db/database.py — Async Database Engine & Session Factory
# ======================================================================
#
# New concepts here (since you know PostgreSQL, focus on Python-specific):
#
# 1. create_async_engine
#    The standard SQLAlchemy engine is synchronous — it blocks while waiting
#    for the DB. `create_async_engine` is a non-blocking version that works
#    inside FastAPI's async event loop using asyncpg under the hood.
#
# 2. async_sessionmaker
#    A factory that creates database session objects. A "session" is a
#    unit-of-work — all queries inside it share a transaction.
#    Think of it like a shopping cart: you add items (SQL ops) and then
#    commit or roll back at the end.
#
# 3. AsyncGenerator + get_db()
#    FastAPI uses "dependency injection" to give routes a DB session.
#    get_db() is an async generator that:
#      - Opens a session before the route runs
#      - Yields it into the route function
#      - Closes it automatically when the route finishes
#    This guarantees sessions are never leaked, even on errors.

import os
from urllib.parse import urlparse, urlunparse
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import DeclarativeBase
from typing import AsyncGenerator

# Read the connection string from the environment
# Format: postgresql+asyncpg://user:pass@host/dbname?sslmode=require
DATABASE_URL = os.getenv("DATABASE_URL", "")

# Neon (and other cloud providers) append query params like:
#   ?sslmode=require&channel_binding=require
# asyncpg doesn't accept these as URL params — it needs ssl=True via connect_args.
# We use urllib.parse to cleanly strip ALL query params from the URL.

_parsed = urlparse(DATABASE_URL)
needs_ssl = "sslmode=require" in _parsed.query

# Rebuild the URL without any query string
DATABASE_URL = urlunparse(_parsed._replace(query=""))
connect_args = {"ssl": True} if needs_ssl else {}

# create_async_engine — the connection pool to our Neon database
engine = create_async_engine(DATABASE_URL, echo=False, connect_args=connect_args)

# async_sessionmaker — a factory for creating sessions
# expire_on_commit=False means objects stay usable after commit
#   (by default SQLAlchemy "expires" them, requiring another DB roundtrip)
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

# Base class for all our ORM models (table definitions)
# All models will inherit from this
class Base(DeclarativeBase):
    pass

# ─── Dependency: get_db ──────────────────────────────────────────
# FastAPI routes declare this as a dependency with Depends(get_db).
# FastAPI calls it before the route, injects the session, and calls
# the cleanup code (after `yield`) when the route finishes.
async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        try:
            yield session          # ← route runs here with this session
            await session.commit() # ← auto-commit on success
        except Exception:
            await session.rollback() # ← auto-rollback on error
            raise
