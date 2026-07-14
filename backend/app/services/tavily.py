import os
import httpx
from app.core.logging_config import logger

TAVILY_API_URL = "https://api.tavily.com/search"

async def search_tavily(query: str, limit: int = 3) -> list:
    """
    Search the live web using Tavily.
    Returns a list of dictionaries with 'title', 'content', and 'url'.
    """
    api_key = os.getenv("TAVILY_API_KEY")
    if not api_key:
        logger.warning("TAVILY_API_KEY is not set. Skipping web search.")
        return []

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(
                TAVILY_API_URL,
                json={
                    "api_key": api_key,
                    "query": query,
                    "search_depth": "basic",
                    "include_answer": False,
                    "max_results": limit
                }
            )
            response.raise_for_status()
            data = response.json()

            # Map to our standard format
            results = []
            for item in data.get("results", []):
                results.append({
                    "id": item.get("url"),
                    "title": item.get("title", "Untitled Web Result"),
                    "abstract": item.get("content", ""), # Map 'content' to 'abstract' so our prompt builder works with it
                    "authors": [],
                    "year": None,
                    "citations": None,
                    "source": "Tavily Web Search",
                    "url": item.get("url")
                })
            
            logger.info(f"Tavily returned {len(results)} web results for: {query}")
            return results

    except Exception as e:
        logger.error(f"Tavily search failed: {e}")
        return []
