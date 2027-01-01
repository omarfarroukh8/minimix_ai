// Browser mirror of services/ai-service/app/rag/* and data/sample_docs/*.md
// Clearly marked SAMPLE documents and MOCK_LOCAL embedder.

export interface RawPolicyDoc {
  doc_id: string;
  language: 'en' | 'ar';
  markdown: string;
}

export const SAMPLE_POLICY_DOCS: RawPolicyDoc[] = [
  {
    doc_id: 'risk_policy_en',
    language: 'en',
    markdown: `# Risk Policy (SAMPLE)

## Daily Loss and Drawdown Limits
All trading accounts are subject to a hard maximum daily loss of 3% of opening equity. When daily realized plus unrealized drawdown reaches 2.5%, the account enters warning status and new risk-increasing orders are paused until the next settlement day.

## Margin Call and Stop-Out
Accounts receive a margin call warning when margin level drops below 120%. Automatic stop-out liquidation begins at 50% margin level, closing the largest losing open position first until margin level recovers above 80%.

## Concentration Limit
No single instrument may exceed 40% of total portfolio margin utilization at the time a new order is placed. Gold (XAU) and major FX pairs are subject to the same 40% concentration cap.`,
  },
  {
    doc_id: 'risk_policy_ar',
    language: 'ar',
    markdown: `# سياسة المخاطر (SAMPLE)

## حدود الخسارة اليومية والتراجع
تخضع جميع حسابات التداول لحد أقصى صارم للخسارة اليومية قدره 3% من صافي حقوق الملكية الافتتاحية. عند وصول التراجع اليومي المحقق وغير المحقق إلى 2.5%، يدخل الحساب في حالة تنبيه وتُعلّق الأوامر الجديدة التي تزيد المخاطر حتى يوم التسوية التالي.

## نداء الهامش والإغلاق التلقائي
يصدر نداء الهامش التحذيري عندما ينخفض مستوى الهامش إلى ما دون 120%. يبدأ الإغلاق التلقائي للصفقات عند مستوى هامش 50%، مع إغلاق أكبر مركز خاسر أولاً حتى يعود مستوى الهامش فوق 80%.

## حد التركز
لا يجوز لأي أداة مالية واحدة أن تتجاوز 40% من إجمالي استخدام هامش المحفظة عند إدخال أمر جديد. يخضع الذهب (XAU) وأزواج العملات الرئيسية لنفس حد التركز البالغ 40%.`,
  },
  {
    doc_id: 'leverage_limits_en',
    language: 'en',
    markdown: `# Leverage Limits (SAMPLE)

## Maximum Leverage by Asset Class
Retail accounts are capped at 1:5 leverage on major FX pairs (such as EURUSD), 1:2 on precious metals including Gold (XAU), 1:2 on US equities (such as AAPL), and 1:1 (no leverage) on spot crypto assets (such as BTC).

## Tiered Reduction for Large Positions
Positions with notional value above 250,000 USD automatically step down one leverage tier. FX exposure above that threshold drops from 1:5 to 1:3, and metals exposure drops from 1:2 to 1:1.5.

## Overnight and Weekend Leverage
From Friday 20:00 UTC until Sunday 22:00 UTC, leverage on open metals and FX positions is conservatively capped at 1:2 to buffer weekend gap risk.`,
  },
  {
    doc_id: 'leverage_limits_ar',
    language: 'ar',
    markdown: `# حدود الرافعة المالية (SAMPLE)

## الحد الأقصى للرافعة حسب فئة الأصل
يُحدد سقف الرافعة المالية لحسابات الأفراد عند 1:5 لأزواج العملات الرئيسية (مثل EURUSD)، و1:2 للمعادن الثمينة بما فيها الذهب (XAU)، و1:2 للأسهم الأمريكية (مثل AAPL)، و1:1 (بدون رافعة) للأصول الرقمية الفورية (مثل BTC).

## التخفيض المتدرج للمراكز الكبيرة
تنخفض المراكز التي تتجاوز قيمتها الاسمية 250,000 دولار أمريكي تلقائياً درجة رافعة واحدة. ينخفض تعرض العملات من 1:5 إلى 1:3، وينخفض تعرض المعادن من 1:2 إلى 1:1.5.

## رافعة التبييت وعطلة نهاية الأسبوع
من الجمعة الساعة 20:00 UTC حتى الأحد الساعة 22:00 UTC، يُقيّد سقف الرافعة المالية لمراكز المعادن والعملات المفتوحة عند 1:2 للتحوط من مخاطر فجوات نهاية الأسبوع.`,
  },
  {
    doc_id: 'trading_hours_en',
    language: 'en',
    markdown: `# Trading Hours (SAMPLE)

## FX and Precious Metals Hours
Major FX pairs (EURUSD) and Gold spot (XAU) trade 24 hours a day from Sunday 22:00 UTC through Friday 21:00 UTC. A daily settlement break runs from 21:00 UTC to 21:15 UTC during which only cancel orders are accepted.

## US Equities Hours
US equities (such as AAPL) trade during regular market hours from 14:30 UTC to 21:00 UTC, Monday through Friday, excluding official exchange holidays.

## Crypto and Weekend Maintenance
Spot crypto (BTC) trades 24/7 except during the scheduled maintenance window every Saturday from 03:00 UTC to 04:00 UTC. Trade settlement cutoffs for daily statements occur at 21:00 UTC.`,
  },
  {
    doc_id: 'trading_hours_ar',
    language: 'ar',
    markdown: `# ساعات التداول (SAMPLE)

## ساعات تداول العملات والمعادن الثمينة
تُتداول أزواج العملات الرئيسية (EURUSD) والذهب الفوري (XAU) على مدار 24 ساعة من الأحد 22:00 UTC حتى الجمعة 21:00 UTC. يوجد توقف تسوية يومي من 21:00 UTC إلى 21:15 UTC تُقبل خلاله أوامر الإلغاء فقط.

## ساعات تداول الأسهم الأمريكية
تُتداول الأسهم الأمريكية (مثل AAPL) خلال ساعات السوق الرسمية من 14:30 UTC إلى 21:00 UTC من الاثنين إلى الجمعة، باستثناء عطلات البورصة الرسمية.

## العملات الرقمية وصيانة نهاية الأسبوع
تُتداول الأصول الرقمية الفورية (BTC) على مدار الساعة طوال الأسبوع باستثناء نافذة الصيانة المجدولة كل يوم سبت من 03:00 UTC إلى 04:00 UTC. يتم قطع التسوية للكشوف اليومية الساعة 21:00 UTC.`,
  },
];

const STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'what', 'when', 'where', 'how',
  'does', 'do', 'did', 'our', 'my', 'your', 'their', 'about', 'for', 'from',
  'into', 'with', 'and', 'or', 'in', 'on', 'of', 'to', 'by', 'at', 'can', 'say',
  'we', 'i', 'it', 'this', 'that', 'as', 'be', 'have', 'has', 'any',
  'ما', 'هو', 'هي', 'هل', 'عن', 'في', 'من', 'على', 'الى', 'إلى', 'مع', 'او',
  'و', 'التي', 'الذي', 'هذا', 'هذه', 'كم', 'متى', 'كيف', 'لنا', 'لدينا', 'بشان',
  'بشأن', 'تنص', 'يقول',
]);

const GENERIC_QUERY_WORDS = new Set([
  'policy', 'policies', 'rule', 'rules', 'limit', 'limits', 'maximum', 'max', 'min',
  'minimum', 'company', 'platform', 'trading', 'trade', 'tell', 'explain', 'allowed',
  'سياسه', 'سياسة', 'قواعد', 'قاعده', 'حد', 'حدود', 'اقصي', 'أقصى', 'ادني', 'شركه',
  'شركة', 'منصه', 'تداول', 'بخصوص', 'اخبرني', 'اشرح', 'مسموح', 'مالي', 'ماليه', 'مالية',
  'say', 'says', 'class', 'asset', 'assets', 'فئه', 'اصل', 'اصول',
]);

const CONCEPT_LEXICON: Record<string, string[]> = {
  risk: ['risk', 'risks', 'مخاطر', 'المخاطر'],
  leverage: ['leverage', 'ratio', 'رافعه', 'رافعة', 'الرافعه', 'الرافعة', 'مضاعفه'],
  margin: ['margin', 'call', 'هامش', 'الهامش', 'نداء'],
  stopout: ['stop', 'stopout', 'stop-out', 'liquidation', 'اغلاق', 'تلقائي', 'تصفيه'],
  drawdown: ['drawdown', 'loss', 'daily', 'خساره', 'خسارة', 'تراجع', 'يومي', 'يوميه'],
  concentration: ['concentration', 'utilization', 'تركز', 'استخدام', 'محفظه', 'محفظة'],
  hours: ['hour', 'hours', 'schedule', 'open', 'close', 'time', 'ساعه', 'ساعات', 'اوقات', 'موعد', 'توقيت'],
  settlement: ['settlement', 'cutoff', 'statement', 'break', 'تسويه', 'قطع', 'كشوف', 'توقف'],
  maintenance: ['maintenance', 'window', 'saturday', 'صيانه', 'صيانة', 'نافذه', 'سبت'],
  overnight: ['overnight', 'weekend', 'gap', 'friday', 'sunday', 'تبييت', 'اسبوع', 'جمعه', 'احد', 'فجوات'],
  tiered: ['tier', 'tiered', 'large', 'notional', 'متدرج', 'كبيره', 'اسميه', 'تخفيض'],
  gold: ['gold', 'xau', 'metal', 'metals', 'precious', 'ذهب', 'الذهب', 'معادن', 'ثمينه'],
  fx: ['fx', 'forex', 'eurusd', 'currency', 'currencies', 'عملات', 'يورو', 'فوركس'],
  equity: ['equity', 'equities', 'stock', 'stocks', 'aapl', 'apple', 'سهم', 'اسهم', 'امريكيه', 'ابل'],
  crypto: ['crypto', 'btc', 'bitcoin', 'بتكوين', 'بيتكوين'],
  retail: ['retail', 'account', 'accounts', 'افراد', 'حساب', 'حسابات'],
};

const CONCEPT_KEYS = Object.keys(CONCEPT_LEXICON).sort();
const HASH_DIM = 48;

export function normalizeArabic(text: string): string {
  return text
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670]/g, '')
    .replace(/\u0640+/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي');
}

function stemEnglish(token: string): string {
  if (token.length <= 3 || !/^[a-z0-9]+$/.test(token)) return token;
  if (token.endsWith('ies') && token.length > 4) return `${token.slice(0, -3)}y`;
  if (token.endsWith('ing') && token.length > 5) return token.slice(0, -3);
  if (token.endsWith('es') && token.length > 4) return token.slice(0, -2);
  if (token.endsWith('s') && !token.endsWith('ss') && token.length > 3) return token.slice(0, -1);
  return token;
}

function stripArabicPrefix(token: string): string {
  if (/[\u0600-\u06FF]/.test(token)) {
    if (['وال', 'بال', 'كال', 'فال'].some((p) => token.startsWith(p)) && token.length >= 6) {
      return token.slice(3);
    }
    if (token.startsWith('لل') && token.length >= 5) return token.slice(2);
    if (token.startsWith('ال') && token.length >= 5) return token.slice(2);
    if (token.startsWith('و') && token.length >= 4) return token.slice(1);
  }
  return token;
}

export function normalizeText(text: string): string {
  return normalizeArabic(text).toLowerCase().trim();
}

export function tokenize(text: string): string[] {
  const norm = normalizeText(text);
  const matches = norm.match(/[a-zA-Z0-9\u0621-\u063A\u0641-\u064A\u066E-\u06D3]+/g) ?? [];
  const out: string[] = [];
  for (const tok of matches) {
    if (STOPWORDS.has(tok)) continue;
    if (/[\u0600-\u06FF]/.test(tok)) {
      const stripped = stripArabicPrefix(tok);
      if (!STOPWORDS.has(stripped) && stripped.length >= 2) out.push(stripped);
    } else {
      const stemmed = stemEnglish(tok);
      if (!STOPWORDS.has(stemmed) && stemmed.length >= 2) out.push(stemmed);
    }
  }
  return out;
}

const TOKEN_TO_CONCEPTS: Record<string, string[]> = {};
for (const [concept, words] of Object.entries(CONCEPT_LEXICON)) {
  for (const w of words) {
    for (const t of tokenize(w)) {
      if (!TOKEN_TO_CONCEPTS[t]) TOKEN_TO_CONCEPTS[t] = [];
      if (!TOKEN_TO_CONCEPTS[t].includes(concept)) TOKEN_TO_CONCEPTS[t].push(concept);
    }
  }
}

export function extractConcepts(text: string): Set<string> {
  const set = new Set<string>();
  for (const tok of tokenize(text)) {
    const hits = TOKEN_TO_CONCEPTS[tok];
    if (hits) hits.forEach((c) => set.add(c));
  }
  return set;
}

function hashToken(tok: string): number {
  let h = 2166136261;
  for (let i = 0; i < tok.length; i += 1) {
    h ^= tok.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % HASH_DIM;
}

function mockEmbed(text: string): number[] {
  const vec = new Array<number>(CONCEPT_KEYS.length + HASH_DIM).fill(0);
  const concepts = extractConcepts(text);
  CONCEPT_KEYS.forEach((k, i) => {
    if (concepts.has(k)) vec[i] = 2.0;
  });
  const offset = CONCEPT_KEYS.length;
  for (const tok of tokenize(text)) {
    vec[offset + hashToken(tok)] += 0.35;
  }
  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0));
  return norm > 0 ? vec.map((v) => v / norm) : vec;
}

function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export interface IndexedChunk {
  chunk_id: string;
  doc_id: string;
  doc_title: string;
  section: string;
  language: 'en' | 'ar';
  is_sample: true;
  text: string;
  normalized_text: string;
  tokens: string[];
  concepts: string[];
  embedding: number[];
}

export function buildSampleIndex(): IndexedChunk[] {
  const chunks: IndexedChunk[] = [];
  for (const doc of SAMPLE_POLICY_DOCS) {
    const lines = doc.markdown.split('\n');
    let title = doc.doc_id;
    let section = 'Overview';
    let body: string[] = [];
    let secIdx = 0;

    const flush = () => {
      if (body.length === 0) return;
      secIdx += 1;
      const text = body.join(' ').trim();
      const indexText = `${title} ${section} ${text}`;
      chunks.push({
        chunk_id: `${doc.doc_id}#s${secIdx}-p1`,
        doc_id: doc.doc_id,
        doc_title: title,
        section,
        language: doc.language,
        is_sample: true,
        text,
        normalized_text: normalizeText(indexText),
        tokens: tokenize(indexText),
        concepts: Array.from(extractConcepts(indexText)).sort(),
        embedding: mockEmbed(`${title} | ${section} | ${text}`),
      });
      body = [];
    };

    for (const raw of lines) {
      const line = raw.trim();
      if (line.startsWith('# ') && !line.startsWith('## ')) {
        title = line.slice(2).trim();
      } else if (line.startsWith('## ')) {
        flush();
        section = line.slice(3).trim();
      } else if (line) {
        body.push(line);
      }
    }
    flush();
  }
  return chunks;
}

export const SAMPLE_INDEX = buildSampleIndex();

const IDF_MAP: Record<string, number> = (() => {
  const df: Record<string, number> = {};
  for (const chunk of SAMPLE_INDEX) {
    for (const tok of new Set(chunk.tokens)) {
      df[tok] = (df[tok] ?? 0) + 1;
    }
  }
  const n = Math.max(SAMPLE_INDEX.length, 1);
  const idf: Record<string, number> = {};
  for (const [tok, freq] of Object.entries(df)) {
    idf[tok] = Math.log((n + 1) / (freq + 1)) + 1.0;
  }
  return idf;
})();

export interface RagChunkMatch {
  chunk_id: string;
  doc_id: string;
  doc_title: string;
  section: string;
  language: 'en' | 'ar';
  is_sample: true;
  text: string;
  vector_score: number;
  keyword_score: number;
  rrf_score: number;
  rerank_score: number;
}

export interface RagSearchResult {
  query: string;
  normalized_query: string;
  embedder_mode: 'MOCK_LOCAL';
  language_filter: 'all' | 'en' | 'ar';
  confident: boolean;
  best_score: number;
  min_confidence: number;
  refusal_reason: 'low_retrieval_confidence' | 'no_matching_documents' | null;
  chunks: RagChunkMatch[];
  candidates_top3: RagChunkMatch[];
  latency_ms: number;
}

export function runHybridRagSearch(
  query: string,
  languageFilter: 'all' | 'en' | 'ar' = 'all',
  minConfidence = 0.55,
  topK = 3,
): RagSearchResult {
  const started = performance.now();
  const normalizedQuery = normalizeText(query);
  const queryTokens = tokenize(query);
  const queryConcepts = extractConcepts(query);
  const queryVec = mockEmbed(query);
  const rrfK = 60;

  const pool = SAMPLE_INDEX.filter(
    (chunk) => languageFilter === 'all' || chunk.language === languageFilter,
  );

  const vecMap: Record<string, number> = {};
  const kwMap: Record<string, number> = {};
  const totalWeight =
    Array.from(new Set(queryTokens)).reduce((sum, t) => sum + (IDF_MAP[t] ?? 1.0), 0) || 1.0;

  for (const chunk of pool) {
    vecMap[chunk.chunk_id] = Number(cosine(queryVec, chunk.embedding).toFixed(4));
    const chunkTokSet = new Set(chunk.tokens);
    const overlapWeight = Array.from(new Set(queryTokens))
      .filter((t) => chunkTokSet.has(t))
      .reduce((sum, t) => sum + (IDF_MAP[t] ?? 1.0), 0);
    const lexRatio = overlapWeight / totalWeight;
    const chunkConcepts = new Set(chunk.concepts);
    const conceptRatio =
      queryConcepts.size > 0
        ? Array.from(queryConcepts).filter((c) => chunkConcepts.has(c)).length / queryConcepts.size
        : 0;
    kwMap[chunk.chunk_id] = Number(Math.min(1, 0.55 * lexRatio + 0.45 * conceptRatio).toFixed(4));
  }

  const vecSorted = [...pool].sort((a, b) => vecMap[b.chunk_id] - vecMap[a.chunk_id]).slice(0, 10);
  const kwSorted = [...pool].sort((a, b) => kwMap[b.chunk_id] - kwMap[a.chunk_id]).slice(0, 10);

  const rrf: Record<string, number> = {};
  vecSorted.forEach((c, idx) => {
    rrf[c.chunk_id] = (rrf[c.chunk_id] ?? 0) + 1 / (rrfK + idx + 1);
  });
  kwSorted.forEach((c, idx) => {
    rrf[c.chunk_id] = (rrf[c.chunk_id] ?? 0) + 1 / (rrfK + idx + 1);
  });

  const substantive = Array.from(new Set(queryTokens)).filter((t) => !GENERIC_QUERY_WORDS.has(t));
  const byId = Object.fromEntries(pool.map((c) => [c.chunk_id, c]));

  const reranked: RagChunkMatch[] = Object.keys(rrf)
    .sort((a, b) => rrf[b] - rrf[a])
    .slice(0, 10)
    .map((cid) => {
      const chunk = byId[cid];
      const vs = vecMap[cid];
      const ks = kwMap[cid];
      const chunkConcepts = new Set(chunk.concepts);
      const chunkTokSet = new Set(chunk.tokens);
      const cov =
        queryConcepts.size > 0
          ? Array.from(queryConcepts).filter((c) => chunkConcepts.has(c)).length /
            queryConcepts.size
          : 0;

      let gp = 1.0;
      if (substantive.length > 0) {
        const cm = substantive.filter((t) => extractConcepts(t).size > 0).length;
        const lm = substantive.filter((t) => chunkTokSet.has(t)).length;
        if (queryConcepts.size === 0) {
          gp = 0.25 + 0.75 * (lm / substantive.length);
        } else {
          const unk = substantive.length - Math.max(cm, lm);
          if (unk > 0) gp = Math.max(0.3, 1.0 - 0.5 * (unk / substantive.length));
        }
      }

      const rr = Number(
        Math.min(1, Math.max(0, (0.44 * Math.max(0, vs) + 0.26 * ks + 0.3 * cov) * gp)).toFixed(4),
      );
      return {
        chunk_id: chunk.chunk_id,
        doc_id: chunk.doc_id,
        doc_title: chunk.doc_title,
        section: chunk.section,
        language: chunk.language,
        is_sample: true as const,
        text: chunk.text,
        vector_score: vs,
        keyword_score: ks,
        rrf_score: Number(rrf[cid].toFixed(5)),
        rerank_score: rr,
      };
    })
    .sort((a, b) => b.rerank_score - a.rerank_score || b.rrf_score - a.rrf_score);

  const bestScore = reranked[0]?.rerank_score ?? 0;
  const confident = bestScore >= minConfidence;
  const latencyMs = Number(Math.max(0.2, performance.now() - started).toFixed(2));

  return {
    query,
    normalized_query: normalizedQuery,
    embedder_mode: 'MOCK_LOCAL',
    language_filter: languageFilter,
    confident,
    best_score: bestScore,
    min_confidence: minConfidence,
    refusal_reason:
      reranked.length === 0
        ? 'no_matching_documents'
        : confident
          ? null
          : 'low_retrieval_confidence',
    chunks: confident ? reranked.slice(0, topK) : [],
    candidates_top3: reranked.slice(0, topK),
    latency_ms: latencyMs,
  };
}
