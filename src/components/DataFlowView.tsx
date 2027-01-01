import { useState } from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { DATA_FLOW_SCENARIOS } from '../data/architecture';

export function DataFlowView() {
  const [scenarioId, setScenarioId] = useState<string>(DATA_FLOW_SCENARIOS[0].id);

  const scenario =
    DATA_FLOW_SCENARIOS.find((s) => s.id === scenarioId) ?? DATA_FLOW_SCENARIOS[0];

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E6EC] pb-5 max-w-3xl">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A] text-balance">
          02. End-to-End Request Data Flows
        </h1>
        <p className="mt-2 text-sm text-[#475569] leading-relaxed">
          Trace how Arabic and English requests move across guardrails, model routing, typed tool
          calls, hybrid retrieval, and output verification before a single token reaches the user.
        </p>
      </div>

      {/* Scenario Selector Tabs */}
      <div
        className="flex flex-wrap gap-2 border-b border-[#E2E6EC] pb-4"
        role="tablist"
        aria-label="Data flow scenarios"
      >
        {DATA_FLOW_SCENARIOS.map((item) => {
          const active = item.id === scenario.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setScenarioId(item.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : 'bg-white text-[#475569] border-[#E2E6EC] hover:border-[#94A3B8] hover:text-[#0F172A]'
              }`}
            >
              {item.title}
            </button>
          );
        })}
      </div>

      {/* Scenario Context Header */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-2">
          <div className="text-xs text-[#64748B] flex flex-wrap items-center gap-2">
            <span>{scenario.outcomeType}</span>
            <span aria-hidden="true">·</span>
            <span>{scenario.language}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{scenario.routeModel}</span>
          </div>
          <p
            dir={scenario.language === 'Arabic' ? 'rtl' : 'ltr'}
            className={`text-lg font-semibold text-[#0F172A] ${
              scenario.language === 'Arabic' ? 'font-arabic text-right' : ''
            }`}
          >
            &ldquo;{scenario.query}&rdquo;
          </p>
          {scenario.queryAr && (
            <p dir="rtl" className="text-sm font-arabic text-[#475569]">
              {scenario.queryAr}
            </p>
          )}
        </div>
        <div className="lg:col-span-5 lg:border-l lg:border-[#E2E6EC] lg:pl-6 flex flex-col justify-center">
          <div className="text-xs font-semibold text-[#0F172A]">Target Guarantee</div>
          <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">
            {scenario.expectedOutcome}
          </p>
        </div>
      </div>

      {/* Step-by-Step Vertical Sequence */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg divide-y divide-[#E2E6EC]">
        {scenario.steps.map((step) => (
          <div key={step.step} className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-3 flex items-start gap-3">
              <div className="w-7 h-7 rounded-md bg-[#F1F5F9] border border-[#E2E6EC] flex items-center justify-center text-xs font-mono font-semibold tabular-nums text-[#0F172A] shrink-0">
                {String(step.step).padStart(2, '0')}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                  <span>{step.actor}</span>
                  <ArrowRight className="w-3 h-3 text-[#94A3B8] shrink-0" aria-hidden="true" />
                  <span className="text-[#1E40AF]">{step.target}</span>
                </div>
                <div className="mt-1 text-xs font-mono tabular-nums text-[#64748B]">
                  Budget: {step.latencyBudget}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-2 min-w-0">
              <div className="text-sm font-medium text-[#0F172A]">{step.action}</div>
              <pre className="text-[11px] leading-relaxed font-mono text-[#334155] bg-[#F8F9FB] border border-[#E2E6EC] rounded p-3 overflow-x-auto whitespace-pre-wrap break-words">
                {step.payload}
              </pre>
            </div>

            <div className="lg:col-span-4 flex items-start gap-2 text-xs text-[#475569] leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <span className="font-semibold text-[#0F172A]">Invariant: </span>
                {step.guardOrInvariant}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
