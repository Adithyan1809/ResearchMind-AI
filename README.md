<div align="center">

# 🧠 ResearchMind AI

### *Multi-Source Academic Search & Real-Time Streaming Research Synthesis*

[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Google Gemini](https://img.shields.io/badge/Google%20Gemini-3.5%20Flash-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)

*Ask any research question — concurrently search Semantic Scholar, arXiv, and the live web, then stream a structured, citation-grounded report in real time.*

</div>

---

## ✨ Key Features

- **Parallel Multi-Source Retrieval:** Queries **Semantic Scholar**, **arXiv** (Atom XML feed), and **Tavily Web Search** concurrently via `asyncio.gather(..., return_exceptions=True)` so partial upstream rate limits or outages never break the search experience.
- **Fault-Tolerant Normalization:** Unifies heterogeneous JSON and XML responses into a single normalized paper schema (`id`, `title`, `abstract`, `authors`, `year`, `citations`, `arxivId`, `pdfUrl`, `source`) with source-level error reporting.
- **Real-Time Streaming Synthesis:** Streams structured research reports token-by-token from FastAPI (`StreamingResponse`) to the React frontend via the Fetch Streams API and `TextDecoder`, rendered live with `react-markdown`.
- **5-Section Citation-Grounded Reports:** Prompts Gemini (`gemini-3.5-flash`) to generate **Executive Summary**, **Key Findings**, **Detailed Analysis**, **Research Landscape**, and **Conclusion & Future Directions** using strict `[1]`, `[2]` source citations.
- **Client-Side TTL Cache & Filtering:** Caches normalized search results in memory for 5 minutes to avoid redundant API hits, with interactive source tabs (`All`, `Semantic Scholar`, `arXiv`), token estimation, and one-click Markdown copy.

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    U["User Browser<br/>React 19 + Vite SPA"] -->|"GET /api/search?q=..."| API["FastAPI Backend<br/>backend/app/main.py"]
    U -->|"POST /api/report<br/>(SSE Stream)"| API

    subgraph ConcurrentSearch["backend/app/services/papers.py (asyncio.gather)"]
        API --> S2["Semantic Scholar<br/>Graph API v1"]
        API --> AX["arXiv Export<br/>Atom XML API"]
        API --> TV["Tavily Search API<br/>(Optional Web Results)"]
    end

    API -->|"client.aio.models.generate_content_stream"| GEM["Google Gemini<br/>gemini-3.5-flash"]
    GEM -->|"Streaming Chunks"| U
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router DOM 7 | Multi-page SPA (`/`, `/search`, `/report`, `/history`) |
| **Markdown Rendering** | `react-markdown` | Live rendering of streamed Gemini research reports |
| **Backend API** | FastAPI, Uvicorn, Pydantic | Async REST & streaming server (`localhost:8000`) |
| **Async HTTP & Parsing** | `httpx`, `xml.etree.ElementTree` | Concurrent API aggregation & arXiv Atom XML parsing |
| **AI Synthesis** | `google-genai` (`gemini-3.5-flash`) | Async streaming synthesis grounded in retrieved abstracts |
| **Code Quality** | `oxlint` | Fast frontend linting |

---

## 📁 Project Structure

```text
ResearchMind-AI/
├── backend/
│   ├── app/
│   │   ├── core/
│   │   │   └── logging_config.py   # Structured application logger
│   │   ├── services/
│   │   │   ├── gemini.py           # Prompt builder & async Gemini stream generator
│   │   │   ├── papers.py           # Concurrent Semantic Scholar + arXiv + Tavily search
│   │   │   └── tavily.py           # Optional live web search client
│   │   └── main.py                 # FastAPI app, CORS, /api/search, /api/report
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── components/
    │   │   └── Navbar.jsx          # Global navigation bar
    │   ├── pages/
    │   │   ├── Home.jsx            # Search landing page & example query chips
    │   │   ├── Search.jsx          # Results grid, source filter tabs, report trigger
    │   │   ├── Report.jsx          # Streaming AI report viewer & Markdown export
    │   │   └── History.jsx         # Research history view (persistence scaffold)
    │   ├── services/
    │   │   ├── api.js              # 5-min TTL cache + /api/search client
    │   │   └── gemini.js           # Streaming reader for /api/report + token estimator
    │   └── App.jsx                 # Client-side routing
    ├── package.json
    └── vite.config.js
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Service health and Swagger docs pointer (`/docs`) |
| `GET` | `/api/search?q=<query>` | Concurrent search across Semantic Scholar, arXiv, and Tavily |
| `POST` | `/api/report` | Streams a Gemini-synthesized Markdown report (`text/event-stream`) |

---

## 🚀 Getting Started

### Prerequisites

- **Python** 3.11+
- **Node.js** 18+ and **npm**
- A **Google Gemini API Key** ([Google AI Studio](https://aistudio.google.com/))

### 1. Clone the Repository

```bash
git clone https://github.com/Adithyan1809/ResearchMind-AI.git
cd ResearchMind-AI
```

### 2. Start the FastAPI Backend

```bash
cd backend
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows:     .venv\Scripts\activate
pip install -r requirements.txt
```

Create `backend/.env`:

```env
GEMINI_API_KEY=your_gemini_api_key
# Optional: raises Semantic Scholar rate limits
SEMANTIC_SCHOLAR_API_KEY=your_s2_api_key
# Optional: enables live web search via Tavily
TAVILY_API_KEY=your_tavily_api_key
```

Run the API server:

```bash
uvicorn app.main:app --reload --port 8000
```

Interactive API documentation will be available at `http://localhost:8000/docs`.

### 3. Start the React Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Visit `http://localhost:5173` in your browser.

---

## 🗺️ Roadmap & Current Notes

- **Core Search & Streaming Synthesis:** Implemented end-to-end across FastAPI and React.
- **Research History Persistence:** The `/history` route currently renders an initial empty state UI (`Persistence added in Phase 6`) ready for database/session storage integration.

---

<div align="center">

Built by **[Adithyan P.](https://github.com/Adithyan1809)**

</div>
