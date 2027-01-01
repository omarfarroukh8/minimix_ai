import { useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import {
  PHASE3_FILES,
  SAMPLE_PROMPTS,
  runSimulatedAgent,
  type SimulatedAgentResponse,
} from '../data/phase2Runner';
import { SAMPLE_INDEX } from '../data/phase3Rag';

export function Phase2View() {
  const [tab, setTab] = useState<'runner' | 'docs'>('runner');
  const [message, setMessage] = useState(SAMPLE_PROMPTS[0].text);
  const [mode, setMode] = useState<'mock' | 'http'>('mock');
  const [docLang, setDocLang] = useState<'all' | 'en' | 'ar'>('en');
  const [minConfidence, setMinConfidence] = useState<number>(0.55);
  const [simulateRetry, setSimulateRetry] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [docsFilter, setDocsFilter] = useState<'all' | 'en' | 'ar'>('all');

  const [response, setResponse] = useState<SimulatedAgentResponse>(() =>
    runSimulatedAgent(SAMPLE_PROMPTS[0].text, {
      mode: 'mock',
      simulateTransientRetry: false,
      docLanguageFilter: 'en',
      minConfidence: 0.55,
    }),
  );

  const curlCommand = `curl -s -X POST http://localhost:8000/api/v1/chat \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify({ message })}' | jq`;

  const handleRun = (overrides?: Partial<{
    text: string;
    mode: 'mock' | 'http';
    docLang: 'all' | 'en' | 'ar';
    minConfidence: number;
    retry: boolean;
  }>) => {
    const nextText = overrides?.text ?? message;
    const nextMode = overrides?.mode ?? mode;
    const nextLang = overrides?.docLang ?? docLang;
    const nextConf = overrides?.minConfidence ?? minConfidence;
    const nextRetry = overrides?.retry ?? simulateRetry;

    setResponse(
      runSimulatedAgent(nextText, {
        mode: nextMode,
        simulateTransientRetry: nextRetry,
        docLanguageFilter: nextLang,
        minConfidence: nextConf,
      }),
    );
  };

  const handleCopyCurl = async () => {
    try {
      await navigator.clipboard.writeText(curlCommand);
      setCopiedCurl(true);
      window.setTimeout(() => setCopiedCurl(false), 1800);
    } catch {
      setCopiedCurl(false);
    }
  };

  const filteredChunks =
    docsFilter === 'all'
      ? SAMPLE_INDEX
      : SAMPLE_INDEX.filter((c) => c.language === docsFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E6EC] pb-4">
        <div className="max-w-3xl">
          <h1 className="text-xl sm:text-3xl font-semibold tracking-tight text-[#0F172A] text-balance">
            Live Slice: Phase 2 Agent &amp; Phase 3 Hybrid RAG
          </h1>
          <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">
            Bilingual EN/AR mirror matching <span className="font-mono text-[#0F172A]">services/ai-service</span>.
            Trading data is <span className="font-mono text-[#0F172A]">MOCK</span>; embeddings are{' '}
            <span className="font-mono text-[#0F172A]">MOCK_LOCAL</span>; all 6 policy docs are{' '}
            <span className="font-mono text-[#0F172A]">SAMPLE</span>. No invoice extraction, auth, Redis, or Docker yet.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#E2E6EC]/70 rounded-lg shrink-0 self-start sm:self-auto" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'runner'}
            onClick={() => setTab('runner')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
              tab === 'runner' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'
            }`}
          >
            Chat &amp; Logs
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'docs'}
            onClick={() => setTab('docs')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
              tab === 'docs' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'
            }`}
          >
            Sample Docs ({SAMPLE_INDEX.length})
          </button>
        </div>
      </div>

      {tab === 'docs' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center p-0.5 bg-[#E2E6EC]/70 rounded-md" role="group" aria-label="Filter document language">
              {(['all', 'en', 'ar'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setDocsFilter(lang)}
                  className={`px-3 py-1 text-xs font-medium rounded cursor-pointer ${
                    docsFilter === lang ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'
                  }`}
                >
                  {lang === 'all' ? 'All Docs' : lang === 'en' ? 'English' : 'Arabic'}
                </button>
              ))}
            </div>
            <span className="text-xs font-mono tabular-nums text-[#64748B]">
              {filteredChunks.length} section chunks · SAMPLE data
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredChunks.map((chunk) => (
              <div key={chunk.chunk_id} className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#64748B] font-mono">
                  <span className="text-[#1E40AF] font-semibold">{chunk.chunk_id}</span>
                  <span aria-hidden="true">·</span>
                  <span>{chunk.language.toUpperCase()}</span>
                  <span aria-hidden="true">·</span>
                  <span>SAMPLE</span>
                </div>
                <div
                  dir={chunk.language === 'ar' ? 'rtl' : 'ltr'}
                  className={chunk.language === 'ar' ? 'font-arabic text-right' : ''}
                >
                  <div className="text-xs font-semibold text-[#0F172A]">
                    {chunk.doc_title} — {chunk.section}
                  </div>
                  <p className="mt-1.5 text-xs text-[#334155] leading-relaxed">{chunk.text}</p>
                </div>
                <div className="pt-2 border-t border-[#E2E6EC] text-[11px] font-mono text-[#64748B] break-words">
                  concepts: {chunk.concepts.join(', ') || 'none'}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Mobile-First Query Panel */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_PROMPTS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    const nextLang = sample.docLang ?? 'all';
                    setMessage(sample.text);
                    setDocLang(nextLang);
                    handleRun({ text: sample.text, docLang: nextLang });
                  }}
                  className="px-2.5 py-2 text-xs text-[#334155] bg-[#F8F9FB] border border-[#E2E6EC] hover:border-[#94A3B8] hover:text-[#0F172A] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleRun();
              }}
              className="space-y-3.5"
            >
              <div>
                <label htmlFor="live-query" className="block text-xs font-medium text-[#475569] mb-1.5">
                  Ask in Arabic or English
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="live-query"
                    type="text"
                    dir={/[\u0600-\u06FF]/.test(message) ? 'rtl' : 'ltr'}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                    placeholder="Ask a position, trade, or policy question..."
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-[#1E40AF] hover:bg-[#1E3A8A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    Run
                  </button>
                </div>
              </div>

              {/* Clean Responsive Controls */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs text-[#475569]">
                <div className="flex items-center gap-2">
                  <span>Docs:</span>
                  <div className="inline-flex items-center p-0.5 bg-[#E2E6EC]/70 rounded-md" role="group" aria-label="RAG language filter">
                    {(['all', 'en', 'ar'] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => {
                          setDocLang(lang);
                          handleRun({ docLang: lang });
                        }}
                        className={`px-2 py-1 font-mono rounded cursor-pointer ${
                          docLang === lang ? 'bg-white text-[#0F172A] shadow-sm font-semibold' : ''
                        }`}
                      >
                        {lang}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span>Threshold:</span>
                  <div className="inline-flex items-center p-0.5 bg-[#E2E6EC]/70 rounded-md" role="group" aria-label="Confidence threshold">
                    {[0.4, 0.55, 0.75].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          setMinConfidence(val);
                          handleRun({ minConfidence: val });
                        }}
                        className={`px-2 py-1 font-mono tabular-nums rounded cursor-pointer ${
                          minConfidence === val ? 'bg-white text-[#0F172A] shadow-sm font-semibold' : ''
                        }`}
                      >
                        {val.toFixed(2)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span>Trading:</span>
                  <div className="inline-flex items-center p-0.5 bg-[#E2E6EC]/70 rounded-md" role="group" aria-label="Trading client mode">
                    {(['mock', 'http'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setMode(m);
                          handleRun({ mode: m });
                        }}
                        className={`px-2 py-1 font-mono rounded cursor-pointer ${
                          mode === m ? 'bg-white text-[#0F172A] shadow-sm font-semibold' : ''
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={simulateRetry}
                    onChange={(e) => {
                      setSimulateRetry(e.target.checked);
                      handleRun({ retry: e.target.checked });
                    }}
                    className="rounded border-[#CBD5E1] text-[#1E40AF]"
                  />
                  <span>1 retry</span>
                </label>
              </div>
            </form>

            {/* Answer Surface */}
            <div className="pt-4 border-t border-[#E2E6EC] space-y-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B]">
                <span
                  className={
                    response.stop_reason === 'completed'
                      ? 'font-semibold text-[#15803D]'
                      : response.stop_reason === 'tool_error'
                        ? 'font-semibold text-[#B91C1C]'
                        : 'font-semibold text-[#B45309]'
                  }
                >
                  {response.stop_reason}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">
                  tool: {response.tool_calls[0]?.tool_name ?? 'none'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  steps {response.steps_used}/{response.max_steps}
                </span>
                {response.rag_log && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      best_score: {response.rag_log.best_score} / {response.rag_log.min_confidence}
                    </span>
                  </>
                )}
              </div>

              <pre
                dir={response.locale === 'ar' ? 'rtl' : 'ltr'}
                className={`p-3.5 rounded-lg bg-[#F8F9FB] border border-[#E2E6EC] text-sm text-[#0F172A] whitespace-pre-wrap break-words leading-relaxed ${
                  response.locale === 'ar' ? 'font-arabic text-right' : 'font-sans'
                }`}
              >
                {response.answer}
              </pre>
            </div>
          </div>

          {/* Retrieval Breakdown (shown whenever search_documents ran) */}
          {response.rag_log && (
            <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E6EC] bg-[#F8F9FB] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#0F172A]">
                  Hybrid Retrieval Ranking ({!response.rag_log.confident ? 'REFUSED' : 'ACCEPTED'})
                </span>
                <span className="font-mono text-[#64748B]">
                  normalized: {response.rag_log.normalized_query}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[560px]">
                  <thead>
                    <tr className="border-b border-[#E2E6EC] text-[11px] font-semibold text-[#475569]">
                      <th className="py-2.5 px-4">Document &amp; Section</th>
                      <th className="py-2.5 px-3">Lang</th>
                      <th className="py-2.5 px-3 text-right">Vector</th>
                      <th className="py-2.5 px-3 text-right">Keyword</th>
                      <th className="py-2.5 px-3 text-right">RRF</th>
                      <th className="py-2.5 px-4 text-right">Rerank</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E6EC] text-xs font-mono tabular-nums">
                    {response.rag_log.candidates_top3.map((c) => (
                      <tr key={c.chunk_id}>
                        <td className="py-2.5 px-4 font-sans">
                          <div className="font-medium text-[#0F172A]">{c.doc_title}</div>
                          <div className="text-[11px] text-[#64748B]">{c.section}</div>
                        </td>
                        <td className="py-2.5 px-3 text-[#475569]">{c.language.toUpperCase()}</td>
                        <td className="py-2.5 px-3 text-right text-[#475569]">{c.vector_score.toFixed(4)}</td>
                        <td className="py-2.5 px-3 text-right text-[#475569]">{c.keyword_score.toFixed(4)}</td>
                        <td className="py-2.5 px-3 text-right text-[#475569]">{c.rrf_score.toFixed(5)}</td>
                        <td
                          className={`py-2.5 px-4 text-right font-semibold ${
                            c.rerank_score >= response.rag_log!.min_confidence
                              ? 'text-[#15803D]'
                              : 'text-[#B91C1C]'
                          }`}
                        >
                          {c.rerank_score.toFixed(4)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Logs + Curl */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-7 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E6EC] bg-[#F8F9FB] flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#0F172A]">Structured JSON Log</span>
                <span className="font-mono text-[#64748B] truncate">trace_id: {response.trace_id}</span>
              </div>
              <pre className="p-4 text-[11px] leading-relaxed font-mono text-[#0F172A] overflow-x-auto max-h-[300px]">
                {JSON.stringify(
                  {
                    tool_calls: response.tool_calls,
                    rag_retrieval_log: response.rag_log
                      ? {
                          event: 'rag_retrieval',
                          embedder_mode: response.rag_log.embedder_mode,
                          language_filter: response.rag_log.language_filter,
                          best_score: response.rag_log.best_score,
                          min_confidence: response.rag_log.min_confidence,
                          refused: !response.rag_log.confident,
                          refusal_reason: response.rag_log.refusal_reason,
                          latency_ms: response.rag_log.latency_ms,
                        }
                      : null,
                  },
                  null,
                  2,
                )}
              </pre>
            </div>

            <div className="xl:col-span-5 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E6EC] bg-[#F8F9FB] flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0F172A]">curl Command</span>
                <button
                  type="button"
                  onClick={handleCopyCurl}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1E40AF] cursor-pointer whitespace-nowrap"
                >
                  {copiedCurl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedCurl ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="p-4 text-[11px] leading-relaxed font-mono text-[#0F172A] overflow-x-auto">
                {curlCommand}
              </pre>
            </div>
          </div>

          {/* Phase 3 Files */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E6EC] bg-[#F8F9FB] flex items-center justify-between gap-2 text-xs">
              <h2 className="font-semibold text-[#0F172A]">Phase 3 Files</h2>
              <span className="font-mono text-[#64748B]">services/ai-service/</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[480px]">
                <tbody className="divide-y divide-[#E2E6EC] text-xs">
                  {PHASE3_FILES.map((file) => (
                    <tr key={file.path}>
                      <td className="py-2.5 px-4 font-mono text-[#1E40AF] whitespace-nowrap">{file.path}</td>
                      <td className="py-2.5 px-4 text-[#475569]">{file.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
