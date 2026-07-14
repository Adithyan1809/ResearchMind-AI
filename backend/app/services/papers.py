# backend/app/services/papers.py — Academic Paper Search Service
# =================================================================
#
# This is the Python equivalent of our frontend/src/services/api.js
# It makes the same calls to arXiv and Semantic Scholar, but now they
# happen SERVER-SIDE, which means:
#
#   1. No CORS issues (servers can talk to any API freely)
#   2. Higher rate limits (S2 treats servers more generously than browsers)
#   3. API keys never touch the browser
#
# New Python concepts you'll see here:
# ────────────────────────────────────
#   - httpx          : async HTTP client (like fetch() but for Python)
#   - async/await    : Python has the same concept as JavaScript
#   - asyncio.gather : Python's equivalent of Promise.allSettled()
#   - xml.etree      : built-in XML parser (for arXiv's Atom feed)
#   - list comprehensions: [x for x in items] — Python's compact map/filter

import os
import asyncio
from xml.etree import ElementTree as ET
import httpx
# pyrefly: ignore [missing-import]
from app.core.logging_config import logger
from app.services.tavily import search_tavily


# ─── Constants ───────────────────────────────────────────────────
# Unlike the frontend, we use the REAL URLs here — no proxy needed!
S2_BASE    = "https://api.semanticscholar.org/graph/v1"
ARXIV_BASE = "https://export.arxiv.org/api/query"

S2_FIELDS = ",".join([
    "title",
    "abstract",
    "authors",
    "year",
    "citationCount",
    "externalIds",
    "openAccessPdf",
    "publicationTypes",
])


# ─── Semantic Scholar Search ──────────────────────────────────────
async def search_semantic_scholar(query: str, limit: int = 8) -> list:
    """
    Fetch academic papers from Semantic Scholar.

    Python type hints: `query: str` means the argument must be a string.
    `-> list` means this function returns a list.
    These are optional but great for documentation and editor autocomplete.

    `async def` means this is a coroutine — it can be paused while
    waiting for network I/O without blocking other operations.
    This is identical to `async function` in JavaScript.
    """
    # Read API key from environment — set in backend/.env
    api_key = os.getenv("SEMANTIC_SCHOLAR_API_KEY", "")

    headers = {}
    if api_key:
        headers["x-api-key"] = api_key

    # httpx.AsyncClient is like fetch() — it makes HTTP requests.
    # `async with` is like a try/finally block — it ensures the
    # HTTP connection is always closed properly, even if an error occurs.
    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.get(
            f"{S2_BASE}/paper/search",
            params={
                "query":  query,
                "fields": S2_FIELDS,
                "limit":  limit,
            },
            headers=headers,
        )
        # raise_for_status() throws an exception on 4xx/5xx responses
        # This is what our JavaScript safeFetch() did manually
        response.raise_for_status()
        data = response.json()

    # Transform raw API response → our clean normalized shape
    # List comprehension: [expression for item in list]
    # Same as: data["data"].map(paper => ({ id: paper.paperId, ... })) in JS
    return [
        {
            "id":        paper.get("paperId"),
            "title":     paper.get("title")     or "Untitled",
            "abstract":  paper.get("abstract")  or "No abstract available.",
            "authors":   [a["name"] for a in (paper.get("authors") or [])],
            "year":      paper.get("year"),
            "citations": paper.get("citationCount") or 0,
            "arxivId":   (paper.get("externalIds") or {}).get("ArXiv"),
            "pdfUrl":    (paper.get("openAccessPdf") or {}).get("url"),
            "source":    "Semantic Scholar",
        }
        for paper in data.get("data", [])
    ]


# ─── arXiv Search ────────────────────────────────────────────────
async def search_arxiv(query: str, limit: int = 10) -> list:
    """
    Fetch preprints from arXiv.
    arXiv returns Atom XML — we parse it with Python's built-in ElementTree.
    """
    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.get(
            ARXIV_BASE,
            params={
                "search_query": f"all:{query}",
                "start":        0,
                "max_results":  limit,
                "sortBy":       "relevance",
                "sortOrder":    "descending",
            },
        )
        response.raise_for_status()

    # Parse the XML response
    # ET.fromstring() converts the raw XML string into a tree we can traverse
    root = ET.fromstring(response.text)

    # XML namespaces — arXiv uses the Atom namespace for all its tags
    # Without this, we'd have to write "{http://www.w3.org/2005/Atom}entry" everywhere
    ns = {"atom": "http://www.w3.org/2005/Atom"}

    papers = []
    for entry in root.findall("atom:entry", ns):
        title    = (entry.findtext("atom:title",   namespaces=ns) or "").strip().replace("\n", " ")
        abstract = (entry.findtext("atom:summary", namespaces=ns) or "").strip().replace("\n", " ")

        authors  = [
            a.findtext("atom:name", namespaces=ns) or ""
            for a in entry.findall("atom:author", ns)
        ]

        # Extract arxiv ID from URL like: http://arxiv.org/abs/2401.12345v1
        raw_id   = entry.findtext("atom:id", namespaces=ns) or ""
        arxiv_id = raw_id.split("/abs/")[-1] if "/abs/" in raw_id else None

        # Extract year from the published date string (e.g., "2024-01-15T...")
        published = entry.findtext("atom:published", namespaces=ns) or ""
        year      = int(published[:4]) if published else None

        papers.append({
            "id":        f"arxiv:{arxiv_id}",
            "title":     title,
            "abstract":  abstract,
            "authors":   authors,
            "year":      year,
            "citations": None,  # arXiv doesn't provide citation counts
            "arxivId":   arxiv_id,
            "pdfUrl":    f"https://arxiv.org/pdf/{arxiv_id}" if arxiv_id else None,
            "source":    "arXiv",
        })

    return papers


# ─── Combined Search ─────────────────────────────────────────────
async def search_all(query: str) -> dict:
    """
    Runs ALL searches concurrently and merges results.

    asyncio.gather() is Python's Promise.allSettled() equivalent.
    `return_exceptions=True` means if one fails, the others still run.
    Without it, a single failure would cancel everything (like Promise.all).

    The results list will contain either the return value OR an Exception object.
    We check `isinstance(result, Exception)` to detect failures.
    """
    results = await asyncio.gather(
        search_semantic_scholar(query, 8),
        search_arxiv(query, 10),
        search_tavily(query, 3), # Add web search!
        return_exceptions=True,
    )

    s2_result, arxiv_result, tavily_result = results

    # isinstance(x, Exception) checks if x is an error object
    s2_papers    = [] if isinstance(s2_result,    Exception) else s2_result
    arxiv_papers = [] if isinstance(arxiv_result, Exception) else arxiv_result
    tavily_items = [] if isinstance(tavily_result, Exception) else tavily_result

    errors = {}
    if isinstance(s2_result,    Exception): errors["semanticScholar"] = str(s2_result)
    if isinstance(arxiv_result, Exception): errors["arxiv"]           = str(arxiv_result)
    if isinstance(tavily_result, Exception): errors["tavily"]         = str(tavily_result)

    return {
        "papers": [*tavily_items, *s2_papers, *arxiv_papers],  # Put Tavily web results at the top!
        "errors": errors,
    }
