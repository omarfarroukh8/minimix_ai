import { runHybridRagSearch, type RagSearchResult } from './phase3Rag';

// Mirrors services/ai-service/app/tools/trading_client.py (MOCK data only)

export interface MockTrade {
  id: string;
  symbol: 'XAU' | 'EURUSD' | 'AAPL' | 'BTC';
  side: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  date: string;
}

export interface MockInstrument {
  symbol: 'XAU' | 'EURUSD' | 'AAPL' | 'BTC';
  name_en: string;
  name_ar: string;
  unit: string;
  quote_currency: string;
}

export const MOCK_INSTRUMENTS: Record<string, MockInstrument> = {
  XAU: { symbol: 'XAU', name_en: 'Gold Spot', name_ar: 'الذهب الفوري', unit: 'troy_oz', quote_currency: 'USD' },
  EURUSD: { symbol: 'EURUSD', name_en: 'Euro / US Dollar', name_ar: 'اليورو / الدولار الأمريكي', unit: 'units', quote_currency: 'USD' },
  AAPL: { symbol: 'AAPL', name_en: 'Apple Inc.', name_ar: 'أبل', unit: 'shares', quote_currency: 'USD' },
  BTC: { symbol: 'BTC', name_en: 'Bitcoin', name_ar: 'بيتكوين', unit: 'btc', quote_currency: 'USD' },
};

export const MOCK_TRADES: MockTrade[] = [
  { id: 'MOCK-T001', symbol: 'XAU', side: 'BUY', quantity: 10.0, price: 2620.5, date: '2027-01-03' },
  { id: 'MOCK-T002', symbol: 'XAU', side: 'BUY', quantity: 5.5, price: 2648.0, date: '2027-01-11' },
  { id: 'MOCK-T003', symbol: 'XAU', side: 'SELL', quantity: 3.0, price: 2665.25, date: '2027-01-18' },
  { id: 'MOCK-T004', symbol: 'XAU', side: 'BUY', quantity: 4.0, price: 2580.0, date: '2026-12-14' },
  { id: 'MOCK-T005', symbol: 'EURUSD', side: 'BUY', quantity: 50000, price: 1.084, date: '2027-01-06' },
  { id: 'MOCK-T006', symbol: 'EURUSD', side: 'SELL', quantity: 20000, price: 1.091, date: '2027-01-19' },
  { id: 'MOCK-T007', symbol: 'AAPL', side: 'BUY', quantity: 25, price: 238.4, date: '2027-01-09' },
  { id: 'MOCK-T008', symbol: 'BTC', side: 'BUY', quantity: 0.4, price: 91250.0, date: '2026-12-22' },
  { id: 'MOCK-T009', symbol: 'BTC', side: 'SELL', quantity: 0.15, price: 94100.0, date: '2027-01-15' },
];

export interface SimulatedToolCall {
  trace_id: string;
  step: number;
  tool_name: string;
  input: Record<string, unknown>;
  output: Record<string, unknown> | null;
  latency_ms: number;
  retries: number;
  status: 'ok' | 'error';
  error: string | null;
}

export interface SimulatedAgentResponse {
  trace_id: string;
  locale: 'en' | 'ar';
  data_source: 'MOCK' | 'SPRING_BOOT_HTTP';
  stop_reason: 'completed' | 'cannot_complete' | 'tool_error';
  steps_used: number;
  max_steps: number;
  answer: string;
  tool_calls: SimulatedToolCall[];
  rag_log: RagSearchResult | null;
  error: string | null;
}

export const SAMPLE_PROMPTS: Array<{
  label: string;
  text: string;
  docLang?: 'all' | 'en' | 'ar';
}> = [
  { label: 'AR · Leverage (→ EN doc)', text: 'ما هي حدود الرافعة المالية للذهب؟', docLang: 'en' },
  { label: 'EN · Margin call (→ AR doc)', text: 'What are the margin call and stop-out rules in our risk policy?', docLang: 'ar' },
  { label: 'Must Refuse (vacation)', text: 'What is our policy on employee vacation days and office dress code?', docLang: 'all' },
  { label: 'AR · Trading hours', text: 'ما هي ساعات تداول الذهب؟', docLang: 'all' },
  { label: 'EN · Gold position', text: 'What is my gold position this month?', docLang: 'all' },
  { label: 'Invoice (Phase 4 boundary)', text: 'Upload this invoice PDF and extract amount', docLang: 'all' },
];

function extractSymbol(lower: string): MockInstrument['symbol'] | null {
  const aliases: Array<[string[], MockInstrument['symbol']]> = [
    [['xau', 'gold', 'الذهب', 'ذهب'], 'XAU'],
    [['eurusd', 'eur/usd', 'euro', 'اليورو', 'يورو'], 'EURUSD'],
    [['aapl', 'apple', 'أبل', 'ابل', 'آبل'], 'AAPL'],
    [['btc', 'bitcoin', 'بيتكوين', 'بتكوين'], 'BTC'],
  ];
  for (const [keys, sym] of aliases) {
    if (keys.some((k) => lower.includes(k))) return sym;
  }
  return null;
}

function extractDateRange(lower: string): { from: string; to: string } | null {
  if (lower.includes('last month') || lower.includes('الشهر الماضي')) {
    return { from: '2026-12-01', to: '2026-12-31' };
  }
  if (
    lower.includes('this month') ||
    lower.includes('هذا الشهر') ||
    lower.includes('الشهر الحالي')
  ) {
    return { from: '2027-01-01', to: '2027-01-31' };
  }
  return null;
}

function extractSide(lower: string): 'BUY' | 'SELL' | null {
  const hasBuy = ['buy', 'bought', 'purchase', 'شراء', 'اشتريت'].some((k) => lower.includes(k));
  const hasSell = ['sell', 'sold', 'بيع', 'بعت'].some((k) => lower.includes(k));
  if (hasBuy && !hasSell) return 'BUY';
  if (hasSell && !hasBuy) return 'SELL';
  return null;
}

function round2(n: number): string {
  return (Math.round((n + Number.EPSILON) * 100) / 100).toFixed(2);
}

function makeTraceId(): string {
  return Math.random().toString(16).slice(2, 14).padEnd(12, '0');
}

const RAG_KEYWORDS = [
  'policy', 'leverage', 'margin', 'stop-out', 'stop out', 'drawdown', 'loss',
  'concentration', 'hours', 'schedule', 'maintenance', 'settlement', 'cutoff',
  'overnight', 'weekend', 'allowed', 'limit', 'limits', 'rule', 'rules', 'cap',
  'سياسة', 'سياسه', 'الرافعة', 'رافعة', 'رافعه', 'الهامش', 'هامش', 'تراجع',
  'خسارة', 'خساره', 'تركز', 'ساعات', 'أوقات', 'اوقات', 'موعد', 'صيانة', 'صيانه',
  'تسوية', 'تسويه', 'تبييت', 'مسموح', 'الحد', 'حدود', 'قواعد', 'مخاطر', 'المخاطر',
  'bonus', 'dress', 'vacation', 'إجازة', 'اجازه', 'anonymous', 'مجهولة', 'dividend', 'tax',
];

export interface RunAgentOptions {
  mode: 'mock' | 'http';
  simulateTransientRetry: boolean;
  docLanguageFilter: 'all' | 'en' | 'ar';
  minConfidence: number;
}

export function runSimulatedAgent(
  message: string,
  options: RunAgentOptions,
): SimulatedAgentResponse {
  const { mode, simulateTransientRetry, docLanguageFilter, minConfidence } = options;
  const started = performance.now();
  const traceId = makeTraceId();
  const locale: 'en' | 'ar' = /[\u0600-\u06FF]/.test(message) ? 'ar' : 'en';
  const dataSource = mode === 'mock' ? 'MOCK' : 'SPRING_BOOT_HTTP';
  const lower = message.toLowerCase();

  // Phase 3 scope boundary: invoice extraction arrives in Phase 4
  if (['invoice', 'pdf', 'فاتورة', 'فواتير'].some((k) => lower.includes(k))) {
    return {
      trace_id: traceId,
      locale,
      data_source: dataSource,
      stop_reason: 'cannot_complete',
      steps_used: 1,
      max_steps: 5,
      answer:
        locale === 'ar'
          ? 'استخراج الفواتير (PDF/صور) غير مفعّل بعد في المرحلة الثالثة (يتوفر حالياً get_position و list_trades و search_documents فقط).'
          : 'Invoice extraction (PDF/image) is not enabled in Phase 3 yet. Currently supported tools: get_position, list_trades, and search_documents.',
      tool_calls: [],
      rag_log: null,
      error: null,
    };
  }

  const runRag = (): SimulatedAgentResponse => {
    const ragRes = runHybridRagSearch(message, docLanguageFilter, minConfidence, 3);
    const call: SimulatedToolCall = {
      trace_id: traceId,
      step: 1,
      tool_name: 'search_documents',
      input: { query: message, language: docLanguageFilter, top_k: 3 },
      output: {
        embedder_mode: ragRes.embedder_mode,
        confident: ragRes.confident,
        best_score: ragRes.best_score,
        min_confidence: ragRes.min_confidence,
        refusal_reason: ragRes.refusal_reason,
        chunks: ragRes.chunks,
      },
      latency_ms: ragRes.latency_ms,
      retries: 0,
      status: 'ok',
      error: null,
    };

    if (!ragRes.confident || ragRes.chunks.length === 0) {
      const answer =
        locale === 'ar'
          ? `لا أعرف — لم تتوفر ثقة كافية في وثائق السياسات للإجابة على هذا السؤال (أعلى درجة تطابق: ${ragRes.best_score}، الحد الأدنى المطلوب: ${ragRes.min_confidence}). لم يتم اختلاق أي سياسة. [المضمّن: ${ragRes.embedder_mode}]`
          : `I don't know — retrieval confidence was below threshold (best score: ${ragRes.best_score}, required: ${ragRes.min_confidence}). No policy information was invented. [Embedder: ${ragRes.embedder_mode}]`;
      return {
        trace_id: traceId,
        locale,
        data_source: dataSource,
        stop_reason: 'cannot_complete',
        steps_used: 2,
        max_steps: 5,
        answer,
        tool_calls: [call],
        rag_log: ragRes,
        error: null,
      };
    }

    const lines = ragRes.chunks.map(
      (chunk) => `- ${chunk.text} [${chunk.doc_title} — ${chunk.section}]`,
    );
    const header =
      locale === 'ar'
        ? `بناءً على وثائق السياسات المعتمدة (أعلى درجة: ${ragRes.best_score}، SAMPLE / ${ragRes.embedder_mode}):`
        : `Based on retrieved policy documents (best score: ${ragRes.best_score}, SAMPLE / ${ragRes.embedder_mode}):`;

    return {
      trace_id: traceId,
      locale,
      data_source: dataSource,
      stop_reason: 'completed',
      steps_used: 2,
      max_steps: 5,
      answer: [header, ...lines].join('\n'),
      tool_calls: [call],
      rag_log: ragRes,
      error: null,
    };
  };

  if (RAG_KEYWORDS.some((k) => lower.includes(k))) {
    return runRag();
  }

  const symbol = extractSymbol(lower);
  const dateRange = extractDateRange(lower);
  const side = extractSide(lower);
  const wantsPosition = ['position', 'holding', 'exposure', 'net', 'مركز', 'مركزي', 'حيازة', 'صافي'].some((k) =>
    lower.includes(k),
  );
  const wantsTrades = ['trade', 'trades', 'list', 'show', 'history', 'order', 'صفقة', 'صفقات', 'تداولات', 'سجل'].some((k) =>
    lower.includes(k),
  );

  const failHttpMode = (toolName: string, input: Record<string, unknown>): SimulatedAgentResponse => {
    const err = 'Spring Boot client unreachable (http://localhost:8080) — switch TRADING_CLIENT_MODE=mock or start Spring Boot.';
    return {
      trace_id: traceId,
      locale,
      data_source: dataSource,
      stop_reason: 'tool_error',
      steps_used: 1,
      max_steps: 5,
      answer:
        locale === 'ar'
          ? `توقف المساعد لأن الأداة ${toolName} فشلت بعد 2 إعادة محاولة: ${err}`
          : `Stopped because tool '${toolName}' failed after 2 retr(ies): ${err}`,
      tool_calls: [
        {
          trace_id: traceId,
          step: 1,
          tool_name: toolName,
          input,
          output: null,
          latency_ms: Number((performance.now() - started + 152.4).toFixed(2)),
          retries: 2,
          status: 'error',
          error: err,
        },
      ],
      rag_log: null,
      error: err,
    };
  };

  if (wantsPosition && symbol) {
    const range = dateRange ?? { from: '2027-01-01', to: '2027-01-31' };
    const input = { symbol, from_date: range.from, to_date: range.to };
    if (mode === 'http') return failHttpMode('get_position', input);

    const inst = MOCK_INSTRUMENTS[symbol];
    const matching = MOCK_TRADES.filter((t) => t.symbol === symbol && t.date >= range.from && t.date <= range.to);
    let buyQty = 0;
    let sellQty = 0;
    let buyNotional = 0;
    for (const t of matching) {
      if (t.side === 'BUY') {
        buyQty += t.quantity;
        buyNotional += t.quantity * t.price;
      } else {
        sellQty += t.quantity;
      }
    }
    const avgBuy = buyQty > 0 ? round2(buyNotional / buyQty) : null;
    const output = {
      symbol,
      instrument_name_en: inst.name_en,
      instrument_name_ar: inst.name_ar,
      unit: inst.unit,
      quote_currency: inst.quote_currency,
      from_date: range.from,
      to_date: range.to,
      net_quantity: round2(buyQty - sellQty),
      buy_quantity: round2(buyQty),
      sell_quantity: round2(sellQty),
      avg_buy_price: avgBuy,
      trade_count: matching.length,
      data_source: 'MOCK',
    };
    const retries = simulateTransientRetry ? 1 : 0;
    const latency = Number((performance.now() - started + (retries ? 51.2 : 0.4)).toFixed(2));
    const answer =
      locale === 'ar'
        ? `صافي مركزك في ${inst.name_ar} (${symbol}) من ${range.from} إلى ${range.to} هو ${output.net_quantity} ${inst.unit} (شراء: ${output.buy_quantity}، بيع: ${output.sell_quantity}، عدد الصفقات: ${output.trade_count})${avgBuy ? ` بمتوسط سعر شراء ${avgBuy} ${inst.quote_currency}` : ''}. [المصدر: MOCK]`
        : `Your net ${inst.name_en} (${symbol}) position from ${range.from} to ${range.to} is ${output.net_quantity} ${inst.unit} (bought: ${output.buy_quantity}, sold: ${output.sell_quantity}, trades: ${output.trade_count}${avgBuy ? `, avg buy price ${avgBuy} ${inst.quote_currency}` : ''}). [Source: MOCK]`;

    return {
      trace_id: traceId,
      locale,
      data_source: 'MOCK',
      stop_reason: 'completed',
      steps_used: 2,
      max_steps: 5,
      answer,
      tool_calls: [
        { trace_id: traceId, step: 1, tool_name: 'get_position', input, output, latency_ms: latency, retries, status: 'ok', error: null },
      ],
      rag_log: null,
      error: null,
    };
  }

  if (wantsTrades || side || (symbol && !wantsPosition)) {
    const input: Record<string, unknown> = { limit: 25 };
    if (symbol) input.symbol = symbol;
    if (side) input.side = side;
    if (dateRange) {
      input.from_date = dateRange.from;
      input.to_date = dateRange.to;
    }
    if (mode === 'http') return failHttpMode('list_trades', input);

    const filtered = MOCK_TRADES.filter((t) => {
      if (symbol && t.symbol !== symbol) return false;
      if (side && t.side !== side) return false;
      if (dateRange && (t.date < dateRange.from || t.date > dateRange.to)) return false;
      return true;
    }).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id.localeCompare(a.id)));

    const output = {
      trades: filtered.map((t) => ({ ...t, quantity: String(t.quantity), price: String(t.price) })),
      total_count: filtered.length,
      truncated: false,
      data_source: 'MOCK',
    };
    const retries = simulateTransientRetry ? 1 : 0;
    const latency = Number((performance.now() - started + (retries ? 50.8 : 0.3)).toFixed(2));
    const lines = filtered.map((t) => `- ${t.date} | ${t.id} | ${t.symbol} | ${t.side} | qty ${t.quantity} @ ${t.price}`);
    const answer =
      filtered.length === 0
        ? locale === 'ar'
          ? 'لم يتم العثور على صفقات مطابقة للفلتر المحدد. [المصدر: MOCK]'
          : 'No trades matched the requested filters. [Source: MOCK]'
        : [
            locale === 'ar'
              ? `تم العثور على ${filtered.length} صفقة (عرض ${filtered.length}) [المصدر: MOCK]:`
              : `Found ${filtered.length} trade(s) (showing ${filtered.length}) [Source: MOCK]:`,
            ...lines,
          ].join('\n');

    return {
      trace_id: traceId,
      locale,
      data_source: 'MOCK',
      stop_reason: 'completed',
      steps_used: 2,
      max_steps: 5,
      answer,
      tool_calls: [
        { trace_id: traceId, step: 1, tool_name: 'list_trades', input, output, latency_ms: latency, retries, status: 'ok', error: null },
      ],
      rag_log: null,
      error: null,
    };
  }

  // Fallback: run RAG so unrecognized questions return calibrated refusal with best_score
  return runRag();
}

export const PHASE3_FILES = [
  { path: 'services/ai-service/data/sample_docs/*.md', role: '3 SAMPLE policy docs in EN + AR (risk, leverage, trading hours)' },
  { path: 'services/ai-service/app/rag/normalize.py', role: 'Arabic normalizer (diacritics, tatweel, Alef/Ya/Ta, لل/ال) + EN stemmer' },
  { path: 'services/ai-service/app/rag/embedder.py', role: 'Swappable MockMultilingualEmbedder & OpenAICompatibleEmbedder' },
  { path: 'services/ai-service/app/rag/ingest.py', role: 'Structure-aware markdown section chunker w/ metadata' },
  { path: 'services/ai-service/app/rag/retriever.py', role: 'Hybrid cosine + keyword IDF + RRF + reranker + refusal cutoff + log' },
  { path: 'services/ai-service/app/tools/schemas.py', role: 'Added SearchDocumentsInput / DocumentChunkResult / SearchDocumentsOutput' },
  { path: 'services/ai-service/app/tools/registry.py', role: 'Registered search_documents(query) tool with trace_id forwarding' },
  { path: 'services/ai-service/app/agent/planner.py', role: 'Routes policy queries to RAG; citation-only claims; "I don\'t know" refusal' },
  { path: 'services/ai-service/tests/test_rag.py', role: 'Tests: AR norm, chunking, AR→EN, EN→AR, citations, refusal & log' },
];
