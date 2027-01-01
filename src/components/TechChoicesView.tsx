import { useState } from 'react';
import { TECH_DECISIONS, type TechDecision } from '../data/architecture';

const CATEGORIES: Array<'All' | TechDecision['category']> = [
  'All',
  'Agent',
  'RAG & Docs',
  'Security',
  'Infra & Ops',
  'Evals',
];

export function TechChoicesView() {
  const [category, setCategory] = useState<'All' | TechDecision['category']>('All');

  const filtered =
    category === 'All'
      ? TECH_DECISIONS
      : TECH_DECISIONS.filter((d) => d.category === category);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E6EC] pb-5">
        <div className="max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A] text-balance">
            03. Technology Choices &amp; Trade-offs
          </h1>
          <p className="mt-2 text-sm text-[#475569] leading-relaxed">
            Deliberately boring, proven infrastructure over experimental frameworks. Every choice
            optimizes for operational predictability, strict auditability, and low migration cost.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-[#64748B] shrink-0">
          {filtered.length} of {TECH_DECISIONS.length} decisions
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter decisions">
        {CATEGORIES.map((cat) => {
          const active = cat === category;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#1E40AF] text-white'
                  : 'bg-white text-[#475569] border border-[#E2E6EC] hover:text-[#0F172A] hover:border-[#94A3B8]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* High-Density Decision Matrix */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-[#F8F9FB] border-b border-[#E2E6EC] text-xs font-semibold text-[#475569]">
                <th className="py-3 px-4 w-[18%]">Concern</th>
                <th className="py-3 px-4 w-[22%]">Decision</th>
                <th className="py-3 px-4 w-[18%]">Rejected</th>
                <th className="py-3 px-4 w-[22%]">Why</th>
                <th className="py-3 px-4 w-[20%]">Trade-off Accepted</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC] text-xs leading-relaxed align-top">
              {filtered.map((row) => (
                <tr key={row.area} className="hover:bg-[#F8F9FB]/80 transition-colors">
                  <td className="py-4 px-4">
                    <div className="font-semibold text-[#0F172A]">{row.area}</div>
                    <div className="mt-0.5 text-[11px] text-[#64748B]">{row.category}</div>
                  </td>
                  <td className="py-4 px-4 font-medium text-[#1E40AF]">{row.chosen}</td>
                  <td className="py-4 px-4 text-[#64748B]">{row.rejected}</td>
                  <td className="py-4 px-4 text-[#334155]">{row.rationale}</td>
                  <td className="py-4 px-4 text-[#475569]">{row.tradeOff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
