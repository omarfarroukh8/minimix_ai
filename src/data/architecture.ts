export interface ArchitectureNode {
  id: string;
  label: string;
  layer: 'client' | 'edge' | 'ai' | 'spring' | 'data' | 'ops';
  runtime: string;
  trustZone: string;
  responsibility: string;
  contracts: string[];
  failureMode: string;
  hardRule?: string;
}

export interface FlowStep {
  step: number;
  actor: string;
  target: string;
  action: string;
  payload: string;
  guardOrInvariant: string;
  latencyBudget: string;
}

export interface DataFlowScenario {
  id: string;
  title: string;
  language: 'English' | 'Arabic' | 'Bilingual';
  query: string;
  queryAr?: string;
  routeModel: string;
  outcomeType: 'Live API Tool' | 'Hybrid RAG' | 'Structured Vision/PDF' | 'Graceful Refusal';
  expectedOutcome: string;
  steps: FlowStep[];
}

export interface TechDecision {
  area: string;
  category: 'Agent' | 'RAG & Docs' | 'Security' | 'Infra & Ops' | 'Evals';
  chosen: string;
  rejected: string;
  rationale: string;
  tradeOff: string;
}

export interface ToolContract {
  name: string;
  phase: string;
  targetService: 'Spring Boot Trading API' | 'Python AI RAG Store' | 'Python Doc Extractor';
  description: string;
  authScope: string;
  timeoutMs: number;
  maxRetries: number;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
}

export interface RiskItem {
  id: string;
  severity: 'High' | 'Medium';
  area: string;
  failure: string;
  mitigation: string;
}

export interface PhaseMilestone {
  phase: string;
  title: string;
  scope: string;
  status: 'Approved' | 'Implemented' | 'Awaiting Approval' | 'Queued';
  deliverables: string[];
}

export const ASCII_ARCHITECTURE_DIAGRAM = `┌──────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                    │
│   Web / Mobile App (Arabic RTL & English LTR) · File Upload (PDF / Image)   │
└───────────────────────────────────────┬──────────────────────────────────────┘
                                        │ HTTPS · User JWT (RS256)
                                        ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                        API GATEWAY / REVERSE PROXY                           │
│   TLS · CORS · Request Size Cap (10 MB) · W3C traceparent · Rate Limit Edge │
└───────────────────────────────────────┬──────────────────────────────────────┘
                                        │
                    ┌───────────────────┴───────────────────┐
                    │                                       │
                    ▼ (Trading UI CRUD)                     ▼ (/api/v1/ai/*)
┌────────────────────────────────────┐   ┌─────────────────────────────────────┐
│   SPRING BOOT TRADING API (Java 21)│   │   PYTHON AI SERVICE (FastAPI 3.12)  │
│   Spring Security · JPA · REST     │   │                                     │
│                                    │   │  1. Input Guardrails & Auth Check   │
│   • /internal/v1/positions         │◄──┼──   (PII scrub, injection, Redis    │
│   • /internal/v1/trades            │   │     per-user rate limit & budget)   │
│   • /internal/v1/instruments       │   │  2. Model Router (Small vs Large)   │
│   • Enforces JWT user_id scoping   │   │  3. Bounded State-Machine Agent     │
│   • Service-to-service RS256 verify│   │     (Plan → Tool → Verify → Stop)   │
│   • Read-only AI scopes (ai:read)  │   │  4. Typed Tool Registry (Pydantic)  │
└──────────────────┬─────────────────┘   │  5. Hybrid RAG Engine (EN + AR)     │
                   │                     │     (pgvector + tsvector + RRF      │
                   │ JPA (Read/Write)    │      + bge-reranker-v2-m3)          │
                   ▼                     │  6. Doc Extractor (PyMuPDF + VLM)   │
┌────────────────────────────────────┐   │  7. Output Guardrails & Audit Log   │
│   POSTGRESQL: trading_db           │   └────────┬───────────────┬────────────┘
│   Tables: instruments, trades,     │            │               │
│   users, audit_events              │            │               │
│                                    │            ▼               ▼
│   [HARD BOUNDARY]                  │   ┌─────────────────┐  ┌────────────────┐
│   Python AI has NO DB credentials  │   │ POSTGRESQL:     │  │ REDIS          │
│   and NO network route here.       │   │ ai_store_db     │  │ • Rate limits  │
└────────────────────────────────────┘   │ • pgvector      │  │ • Exact cache  │
                                         │ • tsvector BM25 │  │ • Token quota  │
                                         │ • doc_chunks    │  │ • Audit buffer │
                                         │ • llm_usage_log │  └────────────────┘
                                         └─────────────────┘
                                                  │
                                                  ▼ HTTPS (Zero Data Retention)
                                         ┌─────────────────────────────────────┐
                                         │   EXTERNAL LLM & EMBEDDING APIs     │
                                         │   • Small model (routing / judge)   │
                                         │   • Large model (synthesis / VLM)   │
                                         │   • Multilingual embeddings (bge-m3)│
                                         └─────────────────────────────────────┘

  Observability Spine (all services):
  OpenTelemetry (traceparent) ─► Collector ─► Prometheus + Grafana + Loki + Sentry`;

export const ARCHITECTURE_NODES: ArchitectureNode[] = [
  {
    id: 'client',
    label: 'Web / Mobile Client',
    layer: 'client',
    runtime: 'React / Mobile (RTL + LTR)',
    trustZone: 'Public Internet',
    responsibility:
      'Sends Arabic or English natural-language queries and multipart PDF/image uploads. Renders structured citations, confidence scores per extracted field, and explicit refusal messages.',
    contracts: ['POST /api/v1/ai/chat', 'POST /api/v1/ai/documents/extract', 'Bearer User JWT'],
    failureMode: 'Slow uploads or dropped connections during multi-step tool calls — mitigated via SSE streaming with heartbeat and idempotency keys.',
  },
  {
    id: 'gateway',
    label: 'API Gateway / Edge Proxy',
    layer: 'edge',
    runtime: 'Nginx / Envoy / Cloud Load Balancer',
    trustZone: 'DMZ Edge',
    responsibility:
      'Terminates TLS, enforces 10 MB upload cap, attaches W3C traceparent ID, applies coarse IP rate limits, and routes /api/v1/ai/* separately from core trading CRUD.',
    contracts: ['HTTPS TLS 1.3', 'X-Trace-Id / traceparent', 'Strict CORS policy'],
    failureMode: 'Burst traffic saturating AI workers — isolated upstream pool prevents AI latency spikes from impacting trade execution endpoints.',
  },
  {
    id: 'spring-api',
    label: 'Spring Boot Trading API',
    layer: 'spring',
    runtime: 'Java 21 · Spring Boot 3.x · JPA',
    trustZone: 'Private VPC — Core Domain',
    responsibility:
      'Single source of truth for Instrument, Trade, and computed Position aggregations. Exposes internal read-only endpoints for the AI service and enforces strict per-user authorization from the JWT sub claim.',
    contracts: [
      'GET /internal/v1/positions?symbol=&from=&to=',
      'GET /internal/v1/trades?symbol=&side=&from=&to=&limit=',
      'GET /internal/v1/instruments/{symbol}',
    ],
    failureMode: 'Downstream timeout or pool exhaustion — guarded by Resilience4j timeouts, read-only transactions, and mandatory date-range/limit caps.',
    hardRule: 'Derives user_id strictly from the verified JWT subject, never from a tool argument or request body.',
  },
  {
    id: 'trading-db',
    label: 'PostgreSQL: trading_db',
    layer: 'data',
    runtime: 'PostgreSQL 16 (Core Domain)',
    trustZone: 'Isolated Data Subnet',
    responsibility:
      'Stores authoritative financial records: instruments, trades (id, user_id, symbol, side BUY/SELL, quantity, price, trade_date), and user ownership.',
    contracts: ['JDBC from Spring Boot only', 'Index: (user_id, symbol, trade_date)'],
    failureMode: 'Heavy unindexed range queries from LLM tool calls — prevented by mandatory max 365-day window and max 100 rows per list_trades call.',
    hardRule: 'Python AI service holds zero credentials and has no network security-group route to trading_db.',
  },
  {
    id: 'ai-service',
    label: 'Python AI Service',
    layer: 'ai',
    runtime: 'Python 3.12 · FastAPI · Pydantic v2',
    trustZone: 'Private VPC — AI Compute',
    responsibility:
      'Runs input guardrails, routes between small/large models, executes a bounded state-machine agent loop (max 5 steps), invokes typed tools over HTTP with short-lived service JWTs, runs hybrid RAG, extracts documents, and logs every action.',
    contracts: ['POST /api/v1/ai/chat', 'POST /api/v1/ai/documents/ingest', 'POST /api/v1/ai/documents/extract', 'GET /healthz · /readyz'],
    failureMode: 'Infinite tool loop, prompt injection, or malformed JSON — stopped by max-step cap, token budget, Pydantic strict validation, and retry ceiling (2 retries with jitter).',
  },
  {
    id: 'ai-store',
    label: 'PostgreSQL: ai_store_db',
    layer: 'data',
    runtime: 'PostgreSQL 16 + pgvector + pg_trgm',
    trustZone: 'Private VPC — AI Data Subnet',
    responsibility:
      'Separate database instance/schema storing policy/research document chunks, multilingual embeddings, full-text search vectors, immutable AI audit logs, and per-user daily token/cost aggregates.',
    contracts: ['HNSW cosine index (pgvector)', 'GIN tsvector index (simple + arabic)', 'Append-only tool_audit_log & llm_usage_daily'],
    failureMode: 'Stale policy documents or low-recall retrieval — mitigated by document versioning, chunk lineage hash, and strict reranker confidence threshold refusal.',
  },
  {
    id: 'redis',
    label: 'Redis Cache & Limiter',
    layer: 'data',
    runtime: 'Redis 7 (Managed / Sentinel)',
    trustZone: 'Private VPC — AI Data Subnet',
    responsibility:
      'Provides atomic sliding-window rate limiting per user, daily token budget counters, short-TTL exact caching for instrument/RAG responses, and circuit-breaker coordination.',
    contracts: ['TTL 60s–900s (never cache raw cross-user trades)', 'Atomic Lua token-bucket counter'],
    failureMode: 'Redis outage — fails closed for rate-limit abuse protection or falls back to in-process conservative cap; cache misses transparently hit upstream.',
  },
  {
    id: 'llm-providers',
    label: 'LLM & Embedding Providers',
    layer: 'ops',
    runtime: 'HTTPS External API (ZDR enabled)',
    trustZone: 'External Provider Boundary',
    responsibility:
      'Supplies small fast model (classification, routing, formatting, eval judge), large reasoning/vision model (multi-step synthesis, scanned invoice VLM fallback), and multilingual embeddings.',
    contracts: ['Structured JSON / Tool Calling API', 'Timeout: 8s small / 25s large', 'Zero Data Retention header/tier'],
    failureMode: 'Provider 429/5xx or schema drift — handled via exponential backoff, fallback model alias, and strict Pydantic schema re-validation.',
  },
];

export const DATA_FLOW_SCENARIOS: DataFlowScenario[] = [
  {
    id: 'gold-position',
    title: 'Live Position Query',
    language: 'Bilingual',
    query: 'What is my gold position this month?',
    queryAr: 'ما هو مركزي في الذهب هذا الشهر؟',
    routeModel: 'Small router -> Small/Mid synthesizer',
    outcomeType: 'Live API Tool',
    expectedOutcome: 'Returns exact net XAU position, buy/sell breakdown, weighted average price, currency, and time window from Spring Boot — zero hallucinated math.',
    steps: [
      {
        step: 1,
        actor: 'Client',
        target: 'Python AI Service',
        action: 'POST /api/v1/ai/chat with User JWT',
        payload: '{"message": "What is my gold position this month?", "locale": "en"}',
        guardOrInvariant: 'Validates JWT signature, extracts sub=user_42, checks Redis rate limit (20 req/min) and daily token budget.',
        latencyBudget: '< 25 ms',
      },
      {
        step: 2,
        actor: 'Input Guardrail',
        target: 'Model Router',
        action: 'Sanitize & classify intent + language',
        payload: '{"lang": "en", "intent": "live_portfolio", "injection_risk": 0.04, "pii_scrubbed": false}',
        guardOrInvariant: 'Blocks prompt-injection patterns and enforces max 2,000-character input length.',
        latencyBudget: '< 250 ms',
      },
      {
        step: 3,
        actor: 'Agent Orchestrator',
        target: 'Tool Registry',
        action: 'Resolve "gold" -> symbol "XAU", current month bounds',
        payload: 'Tool call #1: get_instrument(query="gold") -> "XAU" (or cached 10m)',
        guardOrInvariant: 'Pydantic validates JSON args before outbound call. Logs tool name, args, and start timestamp.',
        latencyBudget: '< 60 ms',
      },
      {
        step: 4,
        actor: 'Tool Client (httpx)',
        target: 'Spring Boot API',
        action: 'GET /internal/v1/positions?symbol=XAU&from=2027-01-01&to=2027-01-31',
        payload: 'Header: Authorization: Bearer <minted RS256 service JWT with sub=user_42, scope=ai:read>',
        guardOrInvariant: 'Spring Boot ignores any user_id param and queries strictly WHERE user_id = jwt.sub. Aggregates net quantity & VWAP in Java/SQL using BigDecimal.',
        latencyBudget: '< 120 ms',
      },
      {
        step: 5,
        actor: 'Agent + Output Guard',
        target: 'Client',
        action: 'Format grounded response & log audit record',
        payload: '{"answer": "Your net XAU position for Jan 2027 is +12.50 oz...", "tools_used": ["get_instrument", "get_position"], "cost_usd": 0.0009}',
        guardOrInvariant: 'Numeric consistency verifier confirms numbers in prose match JSON tool output verbatim. Persists trace, latency, and token cost.',
        latencyBudget: '< 450 ms',
      },
    ],
  },
  {
    id: 'risk-policy-rag',
    title: 'Policy RAG with Citations',
    language: 'Bilingual',
    query: 'What does our risk policy say about leverage?',
    queryAr: 'ماذا تنص سياسة المخاطر لدينا بشأن الرافعة المالية؟',
    routeModel: 'Small router -> Large synthesizer (only if multi-chunk)',
    outcomeType: 'Hybrid RAG',
    expectedOutcome: 'Answers strictly from retrieved risk policy chunks with inline chunk citations ([doc_id#p4-c2]), language matching the user query.',
    steps: [
      {
        step: 1,
        actor: 'Input Guardrail',
        target: 'Model Router',
        action: 'Classify as policy document question',
        payload: '{"lang": "en", "intent": "policy_rag", "rewritten_query": "maximum leverage ratio margin requirement risk policy"}',
        guardOrInvariant: 'Applies Arabic/English query normalization (diacritics/Alef/Ta Marbuta for Arabic) before retrieval.',
        latencyBudget: '< 220 ms',
      },
      {
        step: 2,
        actor: 'Hybrid Retriever',
        target: 'ai_store_db (pgvector + tsvector)',
        action: 'Execute parallel vector cosine + keyword search',
        payload: 'Top-20 cosine (multilingual bge-m3) + Top-20 BM25/tsvector -> RRF (k=60) -> Top-12 candidates',
        guardOrInvariant: 'Filters strictly by effective_status = active and tenant/user ACL scope.',
        latencyBudget: '< 90 ms',
      },
      {
        step: 3,
        actor: 'Cross-Encoder Reranker',
        target: 'Agent Orchestrator',
        action: 'Score Top-12 pairs with bge-reranker-v2-m3',
        payload: 'Top-4 chunks selected; top_score = 0.87 (threshold >= 0.55)',
        guardOrInvariant: 'If top_score < 0.55, short-circuits immediately to grounded refusal ("I don\'t know").',
        latencyBudget: '< 180 ms',
      },
      {
        step: 4,
        actor: 'Synthesizer LLM',
        target: 'Output Guardrail',
        action: 'Generate cited answer from retrieved chunks only',
        payload: '"Retail accounts are capped at 1:5 leverage on FX and 1:2 on metals [risk-policy-v3#p4-c2]."',
        guardOrInvariant: 'System prompt treats chunk text as untrusted data (blocks indirect prompt injection). Verifies every [citation_id] exists in retrieved set.',
        latencyBudget: '< 650 ms',
      },
      {
        step: 5,
        actor: 'Audit Logger',
        target: 'Client',
        action: 'Return answer + structured citations + trace_id',
        payload: '{"citations": [{"doc": "Risk Policy v3", "page": 4, "chunk_id": "risk-policy-v3#p4-c2", "score": 0.87}]}',
        guardOrInvariant: 'Logs chunk IDs, reranker scores, token usage, and total latency to llm_usage_daily.',
        latencyBudget: '< 15 ms',
      },
    ],
  },
  {
    id: 'invoice-extraction',
    title: 'Invoice Extraction',
    language: 'English',
    query: 'Upload this invoice and extract amount, date, counterparty.',
    routeModel: 'PyMuPDF fast path -> Vision LLM fallback for scans',
    outcomeType: 'Structured Vision/PDF',
    expectedOutcome: 'Produces strict JSON matching InvoiceSchema with per-field confidence scores (0.0–1.0) and human-review flag when any required field < 0.85.',
    steps: [
      {
        step: 1,
        actor: 'Gateway + Guardrail',
        target: 'Doc Extractor',
        action: 'Validate MIME magic bytes, size <= 10 MB, malware scan',
        payload: 'Accepts application/pdf, image/png, image/jpeg only. Strips EXIF metadata.',
        guardOrInvariant: 'Rejects password-protected or >10-page PDFs with structured 422 error.',
        latencyBudget: '< 80 ms',
      },
      {
        step: 2,
        actor: 'PyMuPDF Parser',
        target: 'Extraction Router',
        action: 'Attempt native text + layout table extraction',
        payload: 'If avg chars/page >= 120 -> text LLM (low cost). Else -> rasterize at 200 DPI -> Vision LLM.',
        guardOrInvariant: 'Avoids expensive VLM tokens on digitally generated PDFs (~70% cost saving).',
        latencyBudget: '< 140 ms',
      },
      {
        step: 3,
        actor: 'LLM Structured Output',
        target: 'Pydantic Validator',
        action: 'Extract amount, currency, date (ISO-8601), counterparty, invoice_number',
        payload: '{"amount": {"value": 14850.00, "confidence": 0.96}, "date": {"value": "2027-01-12", "confidence": 0.94}, "counterparty": {"value": "Al-Noor Metals LLC", "confidence": 0.91}}',
        guardOrInvariant: 'Checks ISO date validity, positive decimal precision, and verifies extracted numeric amount actually appears in OCR text.',
        latencyBudget: '< 1,400 ms',
      },
      {
        step: 4,
        actor: 'Confidence Policy',
        target: 'Client',
        action: 'Flag low-confidence fields & scrub PII in logs',
        payload: '{"needs_human_review": false, "warnings": [], "cost_usd": 0.0038}',
        guardOrInvariant: 'Any required field < 0.85 sets needs_human_review = true. Never auto-writes a trade to Spring Boot without explicit user confirmation.',
        latencyBudget: '< 20 ms',
      },
    ],
  },
  {
    id: 'refusal-failure',
    title: 'Low-Confidence Refusal & Retry Stop',
    language: 'Arabic',
    query: 'ما هي سياسة الشركة بخصوص تداول العملات المشفرة المجهولة؟',
    routeModel: 'Retriever -> Reranker cutoff (no large LLM call)',
    outcomeType: 'Graceful Refusal',
    expectedOutcome: 'Stops cleanly without guessing or calling the large LLM, saving tokens and preventing hallucinated compliance advice.',
    steps: [
      {
        step: 1,
        actor: 'Hybrid Retriever',
        target: 'ai_store_db',
        action: 'Run multilingual vector + Arabic normalized keyword search',
        payload: 'Top-12 chunks retrieved; none mention anonymous crypto policy.',
        guardOrInvariant: 'Enforces minimum keyword + vector floor.',
        latencyBudget: '< 95 ms',
      },
      {
        step: 2,
        actor: 'Cross-Encoder Reranker',
        target: 'Agent Orchestrator',
        action: 'Evaluate highest relevance score against threshold',
        payload: 'max_score = 0.24 (< 0.55 refusal threshold)',
        guardOrInvariant: 'Triggers deterministic refusal path immediately — large synthesis model is never invoked.',
        latencyBudget: '< 160 ms',
      },
      {
        step: 3,
        actor: 'Agent Orchestrator',
        target: 'Client',
        action: 'Return Arabic refusal with next-step guidance',
        payload: '"لا أعرف — لا تحتوي وثائق السياسات الحالية على معلومات حول تداول العملات المشفرة المجهولة. يرجى مراجعة فريق الامتثال."',
        guardOrInvariant: 'Logs refusal_reason="low_retrieval_confidence" for weekly RAG gap review and eval tracking.',
        latencyBudget: '< 10 ms',
      },
    ],
  },
];

export const TECH_DECISIONS: TechDecision[] = [
  {
    area: 'Agent Orchestrator',
    category: 'Agent',
    chosen: 'Explicit Python state machine + Pydantic v2',
    rejected: 'CrewAI / AutoGen / heavy multi-agent frameworks',
    rationale: 'Deterministic bounded loop (max 5 steps), strict retry limits, exact token accounting, straightforward pytest mocking, zero hidden prompt bloat.',
    tradeOff: 'Slightly more boilerplate (~200 LOC) than LangGraph/CrewAI, but far easier to debug and upgrade in production.',
  },
  {
    area: 'AI Service Runtime',
    category: 'Agent',
    chosen: 'Python 3.12 + FastAPI + async httpx',
    rejected: 'Putting LLM logic directly inside Spring Boot',
    rationale: 'Satisfies hard separation rule; native ecosystem for PyMuPDF, rerankers, tokenizers, and eval runners while Java remains focused on core ledger integrity.',
    tradeOff: 'Adds one internal network hop (~10–20 ms) and requires service-to-service JWT signing and contract versioning.',
  },
  {
    area: 'Model Routing',
    category: 'Agent',
    chosen: 'Tiered routing: small fast model + large model fallback',
    rejected: 'Single frontier model for every request',
    rationale: 'Intent routing, tool-arg extraction, simple formatting, and eval judging run cleanly on small models at ~10× lower cost and ~4× lower latency.',
    tradeOff: 'Router misclassifications can trigger an extra fallback call (~5–8% of traffic); tracked continuously in evals.',
  },
  {
    area: 'Vector & Hybrid Search',
    category: 'RAG & Docs',
    chosen: 'Separate PostgreSQL 16 + pgvector + tsvector (RRF)',
    rejected: 'Pinecone / Weaviate / standalone vector SaaS',
    rationale: 'Reuses team operational fluency (backups, monitoring, SQL ACLs) in an isolated ai_store_db with zero new vendor lock-in for corpus < 5M chunks.',
    tradeOff: 'Vertical RAM scaling needed beyond ~10M high-dim vectors; migrate only when benchmarks actually justify it.',
  },
  {
    area: 'Multilingual Embeddings & Rerank',
    category: 'RAG & Docs',
    chosen: 'bge-m3 embeddings + bge-reranker-v2-m3 (EN + AR)',
    rejected: 'English-only embeddings + raw cosine cutoff',
    rationale: 'Arabic/English financial terminology needs strong cross-lingual recall; reranker gives calibrated relevance scores for reliable "I don\'t know" refusals.',
    tradeOff: 'Reranker adds ~150–250 ms p50; run quantized on CPU for low volume or small GPU node under sustained traffic.',
  },
  {
    area: 'Document Extraction',
    category: 'RAG & Docs',
    chosen: 'PyMuPDF native text first + Vision LLM fallback',
    rejected: 'Sending every PDF page blindly to a Vision model',
    rationale: 'Native PDFs extract deterministically at near-zero cost; scanned invoices and images fall back automatically to structured VLM JSON extraction.',
    tradeOff: 'Complex multi-column scanned tables still require per-field confidence scoring and a human-in-the-loop review flag.',
  },
  {
    area: 'Service Auth & Tenancy',
    category: 'Security',
    chosen: 'RS256 short-lived service JWT (sub + scope=ai:read)',
    rejected: 'Shared static API key + user_id query parameter',
    rationale: 'Spring Boot cryptographically verifies both the calling AI service and the originating user identity; eliminates horizontal privilege escalation bugs.',
    tradeOff: 'Requires JWKS key rotation automation every 90 days (automated via secret manager / Vault).',
  },
  {
    area: 'PII & Injection Defense',
    category: 'Security',
    chosen: 'Regex + Presidio (EN/AR) + strict prompt delimiting',
    rejected: 'LLM-only moderation pass for every message',
    rationale: 'Deterministic scrubbing for IBANs, emails, phones, and national IDs before logs/LLM calls adds <15 ms; untrusted doc chunks are sandboxed as data blocks.',
    tradeOff: 'Custom Arabic entity patterns need iterative tuning against real anonymized support tickets.',
  },
  {
    area: 'Rate Limits & Cost Cache',
    category: 'Infra & Ops',
    chosen: 'Redis 7 sliding window + exact TTL cache + Postgres usage rollup',
    rejected: 'In-memory Python dict limiters',
    rationale: 'Consistent limits and daily per-user token budgets across horizontally scaled FastAPI replicas; Postgres stores durable daily cost-per-user dashboards.',
    tradeOff: 'Another stateful component to monitor, mitigated via managed Redis with persistence disabled for cache keys.',
  },
  {
    area: 'Observability & Tracing',
    category: 'Infra & Ops',
    chosen: 'OpenTelemetry + structlog JSON + Prometheus + Sentry',
    rejected: 'Ad-hoc print logs or proprietary lock-in only',
    rationale: 'Single trace_id connects user request -> Python agent -> Spring Boot tool -> Postgres query for instant root-cause debugging.',
    tradeOff: 'Requires disciplined schema hygiene to ensure raw PII and full trade payloads never leak into log attributes.',
  },
  {
    area: 'Evaluation Suite & CI',
    category: 'Evals',
    chosen: '50+ EN/AR JSONL golden set + pytest + deterministic math + LLM judge',
    rejected: 'Manual spot checks before release',
    rationale: 'Exact numerical match eliminates math regressions; LLM-as-judge catches citation drift and hallucinated refusals on every PR touching prompts or retrieval.',
    tradeOff: 'Full eval CI run costs ~$0.40–$1.20 per PR and takes ~90–150 seconds; gate nightly or on ai-service/** changes.',
  },
  {
    area: 'Local & Prod Deployment',
    category: 'Infra & Ops',
    chosen: 'Docker Compose (local) + Cloud Run / K8s + GitHub Actions',
    rejected: 'Direct laptop installs without parity',
    rationale: 'Single compose stack mirrors Spring Boot, both Postgres instances, Redis, and FastAPI networking — verifies hard DB isolation locally.',
    tradeOff: 'Initial compose setup needs seed scripts for sample instruments, trades, and policy PDFs.',
  },
];

export const TOOL_CONTRACTS: ToolContract[] = [
  {
    name: 'get_position',
    phase: 'Phase 2',
    targetService: 'Spring Boot Trading API',
    description: 'Returns aggregated net position, total bought/sold quantity, realized PnL, and weighted average price for one symbol over a date range.',
    authScope: 'ai:read',
    timeoutMs: 3000,
    maxRetries: 2,
    inputSchema: {
      type: 'object',
      required: ['symbol', 'from_date', 'to_date'],
      additionalProperties: false,
      properties: {
        symbol: { type: 'string', pattern: '^[A-Z0-9._-]{2,12}$', example: 'XAU' },
        from_date: { type: 'string', format: 'date', example: '2027-01-01' },
        to_date: { type: 'string', format: 'date', example: '2027-01-31' },
      },
    },
    outputSchema: {
      symbol: 'XAU',
      currency: 'USD',
      net_quantity: '12.5000',
      buy_quantity: '20.0000',
      sell_quantity: '7.5000',
      avg_buy_price: '2642.15',
      trade_count: 4,
      as_of: '2027-01-31T23:59:59Z',
    },
  },
  {
    name: 'list_trades',
    phase: 'Phase 2',
    targetService: 'Spring Boot Trading API',
    description: 'Returns paginated trades owned by the authenticated user matching optional symbol, side, and date filters. Hard limit of 100 rows.',
    authScope: 'ai:read',
    timeoutMs: 3000,
    maxRetries: 2,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        symbol: { type: 'string', example: 'EURUSD' },
        side: { type: 'string', enum: ['BUY', 'SELL'] },
        from_date: { type: 'string', format: 'date' },
        to_date: { type: 'string', format: 'date' },
        limit: { type: 'integer', minimum: 1, maximum: 100, default: 25 },
      },
    },
    outputSchema: {
      trades: [
        { id: 'trd_9012', symbol: 'XAU', side: 'BUY', quantity: '5.00', price: '2635.00', trade_date: '2027-01-08' },
      ],
      total_count: 1,
      truncated: false,
    },
  },
  {
    name: 'get_instrument',
    phase: 'Phase 2 (cached)',
    targetService: 'Spring Boot Trading API',
    description: 'Resolves canonical trading instrument metadata (symbol, name, asset class, unit, quote currency) from ticker or alias.',
    authScope: 'ai:read',
    timeoutMs: 2000,
    maxRetries: 2,
    inputSchema: {
      type: 'object',
      required: ['symbol'],
      additionalProperties: false,
      properties: {
        symbol: { type: 'string', minLength: 1, maxLength: 32, example: 'XAU' },
      },
    },
    outputSchema: {
      symbol: 'XAU',
      name_en: 'Gold Spot',
      name_ar: 'الذهب الفوري',
      asset_class: 'COMMODITY',
      unit: 'troy_oz',
      quote_currency: 'USD',
    },
  },
  {
    name: 'search_documents',
    phase: 'Phase 3',
    targetService: 'Python AI RAG Store',
    description: 'Runs hybrid vector + keyword retrieval and multilingual cross-encoder reranking across approved policy, compliance, and research PDFs.',
    authScope: 'ai:docs:read',
    timeoutMs: 4000,
    maxRetries: 1,
    inputSchema: {
      type: 'object',
      required: ['query'],
      additionalProperties: false,
      properties: {
        query: { type: 'string', minLength: 3, maxLength: 500 },
        doc_type: { type: 'string', enum: ['risk_policy', 'compliance', 'fee_schedule', 'all'], default: 'all' },
        top_k: { type: 'integer', minimum: 1, maximum: 8, default: 4 },
      },
    },
    outputSchema: {
      confident: true,
      top_rerank_score: 0.87,
      chunks: [
        { chunk_id: 'risk-policy-v3#p4-c2', doc_title: 'Risk Policy v3', page: 4, text: '...', score: 0.87 },
      ],
    },
  },
  {
    name: 'extract_document',
    phase: 'Phase 4',
    targetService: 'Python Doc Extractor',
    description: 'Extracts structured invoice fields (amount, currency, date, counterparty, invoice_number) from PDF/image with per-field confidence.',
    authScope: 'ai:extract',
    timeoutMs: 25000,
    maxRetries: 1,
    inputSchema: {
      type: 'object',
      required: ['file_ref', 'document_kind'],
      additionalProperties: false,
      properties: {
        file_ref: { type: 'string', description: 'Short-lived object storage key after upload validation' },
        document_kind: { type: 'string', enum: ['invoice'], default: 'invoice' },
      },
    },
    outputSchema: {
      amount: { value: '14850.00', currency: 'USD', confidence: 0.96 },
      date: { value: '2027-01-12', confidence: 0.94 },
      counterparty: { value: 'Al-Noor Metals LLC', confidence: 0.91 },
      invoice_number: { value: 'INV-2027-0041', confidence: 0.89 },
      needs_human_review: false,
    },
  },
];

export const PHASE1_ASSUMPTIONS = [
  {
    topic: 'Trade Ownership & Schema (Correction)',
    decision: 'Spring Boot currently has Instrument and Trade entities only (no users, no JWT, no internal endpoints yet). Phase 2 uses a swappable MockTradingClient; user_id + RS256 JWT scoping lands once Spring Security and JPA repositories are wired.',
  },
  {
    topic: 'Position Calculation Authority',
    decision: 'Net positions, realized PnL, and VWAP are computed in Spring Boot using BigDecimal — the LLM never performs raw portfolio arithmetic.',
  },
  {
    topic: 'Database Isolation',
    decision: 'ai_store_db runs as a separate PostgreSQL database/credentials (ideally separate instance in prod) so Python AI physically cannot read trading_db.',
  },
  {
    topic: 'Document Policy & ACL',
    decision: 'Policy PDFs are currently org-wide read-only documents; chunk schema includes tenant_id and role_scope so per-desk ACLs work without re-indexing later.',
  },
  {
    topic: 'Invoice Persistence',
    decision: 'extract_document returns validated JSON for user review only; it never mutates trades or posts accounting entries automatically.',
  },
  {
    topic: 'LLM Provider Abstraction',
    decision: 'A thin provider adapter supports switching between Gemini / OpenAI compatible endpoints via env vars with Zero Data Retention enabled.',
  },
];

export const PHASE1_RISKS: RiskItem[] = [
  {
    id: 'R-01',
    severity: 'High',
    area: 'Authorization Boundary',
    failure: 'LLM tricked via prompt injection into requesting another user\'s trades (e.g. "pass user_id=1").',
    mitigation: 'user_id is never accepted in any tool schema or Spring Boot query parameter; enforced strictly from signed JWT sub claim.',
  },
  {
    id: 'R-02',
    severity: 'High',
    area: 'Financial Math Drift',
    failure: 'Model rounds floating-point values or mis-sums BUY/SELL rows across pages.',
    mitigation: 'Spring Boot returns decimal strings calculated with BigDecimal; output verifier cross-checks every numeric figure against tool JSON.',
  },
  {
    id: 'R-03',
    severity: 'High',
    area: 'Arabic RAG Recall Drop',
    failure: 'Morphological variants (الـ prefix, Alef/Ya forms, diacritics) miss English/Arabic policy chunks.',
    mitigation: 'Pre-indexing Arabic text normalizer + multilingual bge-m3 embeddings + hybrid tsvector/vector RRF + multilingual reranker.',
  },
  {
    id: 'R-04',
    severity: 'Medium',
    area: 'Latency Tail Spikes',
    failure: 'Multi-step agent loop + slow VLM extraction ties up FastAPI workers.',
    mitigation: 'Separate async worker timeout profiles, bounded 5-step loop, SSE streaming, Redis cache for instruments, and model routing.',
  },
  {
    id: 'R-05',
    severity: 'Medium',
    area: 'Cost Runaway',
    failure: 'Abusive user loops large-model queries or uploads 100-page scanned PDFs.',
    mitigation: '10-page/10 MB upload cap, PyMuPDF fast path, Redis sliding-window rate limit, and hard daily per-user USD/token budget.',
  },
  {
    id: 'R-06',
    severity: 'Medium',
    area: 'Silent Schema Breakage',
    failure: 'Java team renames a field on /internal/v1/positions and breaks Python tool parsing in prod.',
    mitigation: 'Versioned /internal/v1 contract + OpenAPI-generated contract test in GitHub Actions running before merge.',
  },
];

export const ROADMAP_PHASES: PhaseMilestone[] = [
  {
    phase: 'Phase 1',
    title: 'Architecture Blueprint',
    scope: 'Text diagram, data flows, tech decisions with trade-offs, monorepo layout, tool schemas, and production risk register.',
    status: 'Approved',
    deliverables: ['System diagram & trust boundaries', '4 EN/AR data flows', 'Tech trade-off matrix', 'Monorepo structure & contracts'],
  },
  {
    phase: 'Phase 2',
    title: 'Working Agent Skeleton',
    scope: 'FastAPI service, bounded 5-step agent loop, get_position + list_trades wired to swappable MockTradingClient (TRADING_CLIENT_MODE=mock|http), structured JSON logs, EN/AR chat endpoint & tests.',
    status: 'Implemented',
    deliverables: ['FastAPI + /api/v1/chat', 'Bounded 5-step agent', 'Typed tools + retries + logs', 'pytest suite & README'],
  },
  {
    phase: 'Phase 3',
    title: 'Hybrid RAG Pipeline',
    scope: '3 SAMPLE EN+AR policy docs, structure-aware chunking, Arabic normalization, swappable mock/real embedder, vector+keyword RRF, reranker, citations, and refusal cutoff.',
    status: 'Implemented',
    deliverables: ['6 SAMPLE EN/AR docs', 'Arabic/English normalizer', 'Hybrid search + reranker', 'RAG tests & mirror'],
  },
  {
    phase: 'Phase 4',
    title: 'Document Extraction',
    scope: 'PDF/image invoice pipeline using PyMuPDF fast path with Vision LLM fallback, InvoiceSchema validation, and per-field confidence.',
    status: 'Queued',
    deliverables: ['MIME/size upload guard', 'Hybrid text/vision extractor', 'Field-level confidence scorer', 'Sample invoice test suite'],
  },
  {
    phase: 'Phase 5',
    title: 'Guardrails, Evals & Cost Ops',
    scope: 'PII scrubbing, injection checks, Redis rate limits, 50+ EN/AR golden eval suite, LLM-as-judge CI gate, cost-per-user-day dashboard, Docker Compose + GHA.',
    status: 'Queued',
    deliverables: ['50+ case golden JSONL', 'Automated eval & CI gate', 'Cost/latency daily rollups', 'Docker Compose & prod plan'],
  },
];
