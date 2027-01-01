# MiniMix AI — Phase 2 & Phase 3 Service

Runnable Python FastAPI agent service with:
- Bounded state-machine loop (`AGENT_MAX_STEPS=5`)
- Phase 2 trading tools: `get_position` and `list_trades` (swappable `MOCK` vs Spring Boot HTTP client)
- Phase 3 Hybrid RAG tool: `search_documents(query)` over 3 SAMPLE bilingual (EN + AR) policy documents
  - Structure-aware markdown section chunking preserving `doc_title`, `section`, `language`, `chunk_id`
  - Arabic normalization (diacritics, tatweel, Alef, Ya, Ta Marbuta, Hamza, `ال` prefix) + English stemming
  - Vector cosine similarity + keyword IDF overlap merged via **Reciprocal Rank Fusion (RRF, k=60)** + calibrated reranker
  - Strict citation rule: every claim cites `[doc_title — section]`
  - Refusal cutoff (`RAG_MIN_CONFIDENCE=0.55`): replies `"I don't know"` / `"لا أعرف"` with `best_score` and never invents policy
- Structured JSON logs for every tool call (`tool_call`) and every retrieval (`rag_retrieval`)

> Intentionally excluded so far: invoice extraction (Phase 4), users/JWT auth, Redis, and Docker.

## What Is MOCK vs REAL

| Component | Current Status | Swap Flag |
| --- | --- | --- |
| Bounded agent loop & retries | **REAL** | `AGENT_MAX_STEPS`, `TOOL_MAX_RETRIES` |
| Arabic normalizer & EN stemmer | **REAL** | Always on |
| Structure-aware section chunker | **REAL** | Always on |
| Hybrid search (vector + keyword + RRF + rerank) | **REAL** algorithm | `RAG_MIN_CONFIDENCE`, `RAG_TOP_K` |
| Structured JSON logs (`tool_call` & `rag_retrieval`) | **REAL** | `LOG_LEVEL` |
| Trading backend data (`Instrument` / `Trade`) | **MOCK** sample data | `TRADING_CLIENT_MODE=http` |
| Policy documents (`data/sample_docs/*.md`) | **SAMPLE** (3 EN + 3 AR) | Replace directory files |
| Embedding model (`MockMultilingualEmbedder`) | **MOCK_LOCAL** (concept+hash vectors) | `EMBEDDING_MODE=openai_compatible` |
| Agent planner (`RuleBasedBilingualPlanner`) | **STUB** (zero-key deterministic EN/AR) | `LLM_PROVIDER=openai_compatible` |

## Run Locally

```bash
cd services/ai-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
pytest -v
uvicorn app.main:app --reload --port 8000
```

## Example curl Commands

```bash
# Health check (shows indexed_chunks, embedding_mode, tools)
curl -s http://localhost:8000/healthz | jq

# Phase 3: English policy question (returns cited chunks)
curl -s -X POST http://localhost:8000/api/v1/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "What does our risk policy say about leverage?"}' | jq

# Phase 3: Arabic policy question (cross-lingual hybrid search)
curl -s -X POST http://localhost:8000/api/v1/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "ما هي حدود الرافعة المالية للذهب؟"}' | jq

# Phase 3: Low-confidence refusal (must return "I don't know" + best_score)
curl -s -X POST http://localhost:8000/api/v1/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "What is our policy on employee vacation days?"}' | jq
```

## Swap Mocks for Real Providers

```bash
TRADING_CLIENT_MODE=http \
TRADING_API_BASE_URL=http://localhost:8080 \
EMBEDDING_MODE=openai_compatible \
EMBEDDING_API_BASE_URL=https://api.openai.com/v1 \
EMBEDDING_API_KEY=your-key \
EMBEDDING_MODEL=text-embedding-3-small \
  uvicorn app.main:app --port 8000
```

## What Can Break in Production (Phase 3)

1. **Mock embedder lexical limits** — `MOCK_LOCAL` handles the domain concept lexicon and exact tokens only; swap to `bge-m3` or `text-embedding-3-small` before real user traffic.
2. **In-memory index resets on restart** — Phase 3 indexes sample markdown in RAM at boot; move chunks/vectors to isolated `ai_store_db` (`pgvector` + `tsvector`) before scaling replicas.
3. **Threshold drift after swapping embedders** — Cosine/reranker score distributions differ per model; recalibrate `RAG_MIN_CONFIDENCE` using the Phase 5 golden dataset before enforcing cutoffs.
4. **No auth/ACLs on documents yet** — All 6 sample docs are global read-only; add tenant/role metadata filters before ingesting confidential desk policies.
5. **Indirect prompt injection in ingested PDFs** — Always wrap retrieved chunk text inside untrusted data delimiters once an LLM synthesizer is turned on.
