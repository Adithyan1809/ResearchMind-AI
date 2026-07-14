# backend/app/main.py — Core FastAPI Application Entry Point
# ==============================================================
#
# IMPORTANT: load_dotenv() MUST run before importing app.db.database
# because database.py reads os.getenv("DATABASE_URL") at module level
# (when create_async_engine is called). If we load .env after that
# import, the variable is still empty and SQLAlchemy crashes.
import os
from dotenv import load_dotenv

load_dotenv(dotenv_path=os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env"))

# ↑ .env is loaded — now all os.getenv() calls in imported modules will work
# pyrefly: ignore [missing-import]
from app.core.logging_config import logger
from fastapi import FastAPI, HTTPException, Query, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.papers import search_all
from app.db.database import engine, Base, get_db
from app.db.models import Report
from app.services.reports import save_report, get_all_reports, get_report_by_id, delete_report

app = FastAPI(
    title="ResearchMind AI API",
    description="Backend services for academic paper search and AI synthesis",
    version="1.0.0"
)

# ─── Startup Event ────────────────────────────────────────────
# @app.on_event("startup") runs once when the server starts.
# We use it to create the database tables if they don't exist yet.
# Base.metadata.create_all() generates CREATE TABLE IF NOT EXISTS
# for every model that inherits from Base.
# In production you'd use Alembic migrations instead, but this
# is great for development.
@app.on_event("startup")
async def create_tables():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Database tables created/verified")

# ─── CORS (Cross-Origin Resource Sharing) Configuration ───────
# Since our React frontend runs on localhost:5173/5174 and FastAPI runs on localhost:8000,
# they are considered different "origins" by the browser.
# We must explicitly tell our backend to accept requests from our frontend.
origins = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:5174",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],  # Allow all HTTP methods (GET, POST, OPTIONS, etc.)
    allow_headers=["*"],  # Allow all request headers
)

@app.get("/")
def read_root():
    """
    Root status check endpoint.
    """
    return {
        "status": "online",
        "message": "Welcome to ResearchMind AI Backend API",
        "api_docs": "/docs"
    }


@app.get("/api/search")
async def search_papers(
    q: str = Query(..., min_length=1, description="Search query for academic papers")
):
    """
    Search academic papers from arXiv and Semantic Scholar.

    GET /api/search?q=your+query

    New concepts:
    ─────────────
    `async def` — this route is async because it makes network requests.
        FastAPI automatically runs async routes in an event loop,
        allowing many requests to be handled concurrently.

    `Query(...)` — FastAPI's way of declaring and VALIDATING query parameters.
        `...`          means the parameter is REQUIRED (no default).
        `min_length=1` means it must be at least 1 character.
        If validation fails, FastAPI automatically returns a 422 error
        with a helpful message — you don't write that code yourself.

    Docstrings in FastAPI endpoints are shown in the /docs Swagger UI,
    making your API self-documenting.
    """
    logger.info(f"Search started | Query: {q}")
    try:
        result = await search_all(q)
        logger.info(f"Search completed | Papers returned: {len(result['papers'])}")

        return result


    except Exception as e:
        # HTTPException tells FastAPI to return a proper HTTP error response
        # instead of a 500 Internal Server Error with a Python traceback.
        # status_code=502 = "Bad Gateway" — we tried to reach an upstream API and failed.
        raise HTTPException(status_code=502, detail=str(e))


# ─── Report Generation Route (Streaming) ──────────────────────

from pydantic import BaseModel
from typing import List, Optional
from fastapi.responses import StreamingResponse
from app.services.gemini import generate_report_stream

# Pydantic models define the expected shape of incoming JSON requests.
# FastAPI will automatically validate the request body against this model.
class Paper(BaseModel):
    id: Optional[str] = None
    title: str
    abstract: Optional[str] = None
    authors: List[str] = []
    year: Optional[int] = None
    citations: Optional[int] = None
    source: str

class ReportRequest(BaseModel):
    query: str
    papers: List[Paper]

@app.post("/api/report")
async def generate_report(request: ReportRequest):
    """
    Generate an AI research report using Gemini.
    
    This endpoint streams the response back to the client using Server-Sent Events (SSE).
    """
    logger.info(f"Report generation started | Query: {request.query}")
    
    # We pass the generator function directly to StreamingResponse.
    # media_type="text/event-stream" is the standard for Server-Sent Events (SSE).
    return StreamingResponse(
        generate_report_stream(request.query, [p.model_dump() for p in request.papers]),
        media_type="text/event-stream"
    )


# ─── History & Persistence Routes ─────────────────────────────

class SaveReportRequest(BaseModel):
    query: str
    content: str
    paper_count: int

@app.get("/api/history")
async def list_history(db: AsyncSession = Depends(get_db)):
    """
    Return all saved reports, newest first.

    `Depends(get_db)` is FastAPI's dependency injection.
    FastAPI sees this and automatically:
      1. Calls get_db() to open an async DB session
      2. Injects it as `db` into this function
      3. Calls the cleanup in get_db() after the route returns

    This is equivalent to a middleware that opens/closes DB connections,
    but scoped per-route rather than globally.
    """
    reports = await get_all_reports(db)
    return {"reports": [r.to_dict() for r in reports]}


@app.post("/api/report/save")
async def save_report_route(
    request: SaveReportRequest,
    db: AsyncSession = Depends(get_db)
):
    """Save a completed report to the database."""
    report = await save_report(
        db,
        query=request.query,
        content=request.content,
        paper_count=request.paper_count,
    )
    return report.to_dict()


@app.delete("/api/report/{report_id}")
async def delete_report_route(
    report_id: str,
    db: AsyncSession = Depends(get_db)
):
    """
    Delete a report by ID.

    {report_id} is a path parameter — FastAPI extracts it from the URL.
    DELETE /api/report/abc-123 → report_id = "abc-123"
    """
    deleted = await delete_report(db, report_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Report not found")
    return {"deleted": True, "id": report_id}
