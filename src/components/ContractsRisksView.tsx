import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  PHASE1_ASSUMPTIONS,
  PHASE1_RISKS,
  ROADMAP_PHASES,
  TOOL_CONTRACTS,
} from '../data/architecture';

export function ContractsRisksView() {
  const [toolName, setToolName] = useState<string>(TOOL_CONTRACTS[0].name);
  const [copiedSchema, setCopiedSchema] = useState(false);

  const activeTool =
    TOOL_CONTRACTS.find((t) => t.name === toolName) ?? TOOL_CONTRACTS[0];

  const handleCopySchema = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(activeTool.inputSchema, null, 2));
      setCopiedSchema(true);
      window.setTimeout(() => setCopiedSchema(false), 1800);
    } catch {
      setCopiedSchema(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E2E6EC] pb-5 max-w-3xl">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A] text-balance">
          05. Tool Contracts, Risks &amp; Delivery Gate
        </h1>
        <p className="mt-2 text-sm text-[#475569] leading-relaxed">
          Typed JSON schemas planned for Phases 2–4, explicit assumptions made where requirements
          were ambiguous, failure modes that can break in production, and the five-phase rollout.
        </p>
      </div>

      {/* Tool Contract Inspector */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <h2 className="text-lg font-semibold text-[#0F172A]">Typed Tool Contracts (5 Tools)</h2>
          <span className="text-xs text-[#64748B]">
            Every call logs input, sanitized output, latency, retries, and USD cost
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Tool schemas">
          {TOOL_CONTRACTS.map((tool) => {
            const active = tool.name === activeTool.name;
            return (
              <button
                key={tool.name}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setToolName(tool.name)}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#475569] border-[#E2E6EC] hover:border-[#94A3B8] hover:text-[#0F172A]'
                }`}
              >
                {tool.name}
              </button>
            );
          })}
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[#64748B] flex flex-wrap items-center gap-2">
                <span>{activeTool.phase}</span>
                <span aria-hidden="true">·</span>
                <span>{activeTool.targetService}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">scope: {activeTool.authScope}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">timeout: {activeTool.timeoutMs} ms</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">max retries: {activeTool.maxRetries}</span>
              </div>
              <p className="mt-1.5 text-sm text-[#334155]">{activeTool.description}</p>
            </div>
            <button
              type="button"
              onClick={handleCopySchema}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-[#F8F9FB] border border-[#E2E6EC] hover:border-[#94A3B8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedSchema ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedSchema ? 'Copied' : 'Copy Input Schema'}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E6EC]">
            <div className="p-5">
              <div className="text-xs font-semibold text-[#0F172A] mb-2">Input JSON Schema</div>
              <pre className="text-[11px] leading-relaxed font-mono text-[#0F172A] bg-[#F8F9FB] border border-[#E2E6EC] rounded p-3 overflow-x-auto">
                {JSON.stringify(activeTool.inputSchema, null, 2)}
              </pre>
            </div>
            <div className="p-5">
              <div className="text-xs font-semibold text-[#0F172A] mb-2">Canonical Output Shape</div>
              <pre className="text-[11px] leading-relaxed font-mono text-[#0F172A] bg-[#F8F9FB] border border-[#E2E6EC] rounded p-3 overflow-x-auto">
                {JSON.stringify(activeTool.outputSchema, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* Assumptions & Production Risks */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-5 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2E6EC] bg-[#F8F9FB]">
            <h2 className="text-sm font-semibold text-[#0F172A]">Explicit Assumptions</h2>
          </div>
          <dl className="divide-y divide-[#E2E6EC]">
            {PHASE1_ASSUMPTIONS.map((item) => (
              <div key={item.topic} className="px-5 py-3.5">
                <dt className="text-xs font-semibold text-[#0F172A]">{item.topic}</dt>
                <dd className="mt-1 text-xs text-[#475569] leading-relaxed">{item.decision}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="xl:col-span-7 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2E6EC] bg-[#F8F9FB]">
            <h2 className="text-sm font-semibold text-[#0F172A]">What Can Break in Production</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b border-[#E2E6EC] text-xs font-semibold text-[#475569]">
                  <th className="py-2.5 px-4 w-[14%]">Severity</th>
                  <th className="py-2.5 px-4 w-[24%]">Area</th>
                  <th className="py-2.5 px-4 w-[31%]">Failure Mode</th>
                  <th className="py-2.5 px-4 w-[31%]">Mitigation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC] text-xs leading-relaxed align-top">
                {PHASE1_RISKS.map((risk) => (
                  <tr key={risk.id}>
                    <td
                      className={`py-3 px-4 font-semibold whitespace-nowrap ${
                        risk.severity === 'High' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                      }`}
                    >
                      {risk.severity}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#0F172A]">{risk.area}</td>
                    <td className="py-3 px-4 text-[#475569]">{risk.failure}</td>
                    <td className="py-3 px-4 text-[#334155]">{risk.mitigation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* 5-Phase Delivery Plan */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#0F172A]">Phased Delivery Roadmap</h2>
        <div className="bg-white border border-[#E2E6EC] rounded-lg divide-y divide-[#E2E6EC]">
          {ROADMAP_PHASES.map((item) => {
            const current = item.phase === 'Phase 1';
            return (
              <div
                key={item.phase}
                className={`p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start ${
                  current ? 'bg-[#EFF6FF]/40' : ''
                }`}
              >
                <div className="lg:col-span-3">
                  <div className="text-xs font-mono text-[#64748B] flex items-center gap-2">
                    <span>{item.phase}</span>
                    <span aria-hidden="true">·</span>
                    <span className={current ? 'text-[#1E40AF] font-medium' : ''}>
                      {item.status}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[#0F172A]">{item.title}</div>
                </div>
                <p className="lg:col-span-5 text-xs text-[#475569] leading-relaxed">{item.scope}</p>
                <div className="lg:col-span-4 text-xs text-[#334155] leading-relaxed">
                  {item.deliverables.join(' · ')}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
