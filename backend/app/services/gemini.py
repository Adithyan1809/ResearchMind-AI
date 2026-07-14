import os
from google import genai
from app.core.logging_config import logger

def build_research_prompt(query: str, papers: list) -> str:
    """
    Builds the prompt using the user's query and the formatted papers.
    This was moved from the frontend to the backend!
    """
    papers_text = ""
    for i, paper in enumerate(papers):
        authors = ", ".join(paper.get("authors", [])[:3])
        if len(paper.get("authors", [])) > 3:
            authors += " et al."
            
        citations = paper.get("citations")
        citation_str = f"{citations:,}" if citations is not None else "N/A"
        
        papers_text += f"""
[{i + 1}] "{paper.get("title")}"
Authors: {authors}
Year: {paper.get("year") or 'Unknown'}
Citations: {citation_str}
Source: {paper.get("source")}
Abstract: {paper.get("abstract") or 'No abstract available.'}
---
"""

    return f"""You are an expert research analyst and academic writer.

A user asked the following research question:
"{query}"

I have gathered {len(papers)} relevant academic papers and web sources. 
Please analyze them and write a comprehensive, well-structured research report.

═══════════════════════════════════════
PAPERS & SOURCES:
═══════════════════════════════════════

{papers_text}

═══════════════════════════════════════
REPORT REQUIREMENTS:
═══════════════════════════════════════

Write a professional research report with EXACTLY these sections in order:

## Executive Summary
2-3 sentences summarizing the current state of research on this topic.

## Key Findings
5-7 bullet points of the most important discoveries/conclusions from these sources.
Cite sources using their numbers, e.g. [1], [3].

## Detailed Analysis
3-4 paragraphs discussing themes, patterns, agreements, and contradictions across the sources.
Compare methodologies. Note which papers are most influential.

## Research Landscape
A brief assessment of:
- How mature is this field?
- What approaches dominate?
- Where do researchers disagree?

## Conclusion & Future Directions
2-3 paragraphs wrapping up and suggesting where research is headed.

═══════════════════════════════════════
FORMATTING RULES:
═══════════════════════════════════════
- Use Markdown formatting (## headers, **bold**, bullet points)
- Cite sources by number like [1], [2], [4] after relevant statements
- Be specific — quote or paraphrase actual content from the abstracts
- Do NOT make up facts, statistics, or claims not present in the sources
- Write for an intelligent but non-specialist audience
"""

async def generate_report_stream(query: str, papers: list):
    """
    Async generator that streams chunks of the AI's response using the new 
    Google GenAI Python SDK.
    """
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        error_msg = "GEMINI_API_KEY is missing from backend/.env"
        logger.error(error_msg)
        yield f"Error: {error_msg}"
        return

    logger.info(f"Generating report for query: '{query}' with {len(papers)} sources.")
    prompt = build_research_prompt(query, papers)

    # Initialize the official Google GenAI Client
    client = genai.Client(api_key=api_key)

    try:
        # Use aio for async streaming
        response = await client.aio.models.generate_content_stream(
            model='gemini-3.5-flash',
            contents=prompt
        )

        async for chunk in response:
            if chunk.text:
                yield chunk.text

    except Exception as e:
        logger.error(f"Gemini API Error: {str(e)}")
        yield f"\n\n**Error during generation**: {str(e)}"
