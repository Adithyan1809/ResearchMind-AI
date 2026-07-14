# backend/app/main.py — Core FastAPI Application Entry Point
# ==============================================================
# pyrefly: ignore [missing-import]
from app.core.logging_config import logger
import os
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from app.services.papers import search_all

# Load env variables from the backend/.env file
# This must happen before configuring services that use env variables
load_dotenv(dotenv_path=os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env"))

app = FastAPI(
    title="ResearchMind AI API",
    description="Backend services for academic paper search and AI synthesis",
    version="1.0.0"
)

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
