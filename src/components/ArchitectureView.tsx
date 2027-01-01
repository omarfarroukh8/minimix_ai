import { useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, Check, Copy, Lock } from 'lucide-react';
import {
  ARCHITECTURE_NODES,
  ASCII_ARCHITECTURE_DIAGRAM,
  type ArchitectureNode,
} from '../data/architecture';

export function ArchitectureView() {
  const [mode, setMode] = useState<'interactive' | 'ascii'>('interactive');
  const [selectedId, setSelectedId] = useState<string>('ai-service');
  const [copied, setCopied] = useState(false);

  const selectedNode: ArchitectureNode =
    ARCHITECTURE_NODES.find((node) => node.id === selectedId) ?? ARCHITECTURE_NODES[4];

  const handleCopyAscii = async () => {
    try {
      await navigator.clipboard.writeText(ASCII_ARCHITECTURE_DIAGRAM);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const renderNodeButton = (id: string, emphasizeHardRule = false) => {
    const node = ARCHITECTURE_NODES.find((n) => n.id === id);
    if (!node) return null;
    const isSelected = node.id === selectedId;
    return (
      <button
        type="button"
        onClick={() => setSelectedId(node.id)}
        className={`w-full text-left p-4 rounded-lg border transition-colors cursor-pointer ${
          isSelected
            ? 'bg-[#EFF6FF] border-[#1E40AF] text-[#0F172A]'
            : emphasizeHardRule
              ? 'bg-[#FEF2F2]/60 border-[#FECACA] hover:border-[#DC2626] text-[#0F172A]'
              : 'bg-white border-[#E2E6EC] hover:border-[#94A3B8] text-[#0F172A]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="text-sm font-semibold leading-snug">{node.label}</div>
          {emphasizeHardRule && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B91C1C] shrink-0 whitespace-nowrap">
              <Lock className="w-3 h-3" aria-hidden="true" />
              Isolated
            </span>
          )}
        </div>
        <div className="mt-1 text-xs font-mono text-[#475569] truncate">{node.runtime}</div>
        <div className="mt-2 text-xs text-[#64748B]">{node.trustZone}</div>
      </button>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E6EC] pb-5">
        <div className="max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A] text-balance">
            01. System Architecture &amp; Trust Boundaries
          </h1>
          <p className="mt-2 text-sm text-[#475569] leading-relaxed">
            Hard process and database isolation: the Python AI service never holds credentials or
            network access to <span className="font-mono text-[#0F172A]">trading_db</span>. Every
            live lookup crosses an authenticated RS256 HTTP boundary into Spring Boot.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-1 bg-[#E2E6EC]/70 rounded-lg" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'interactive'}
              onClick={() => setMode('interactive')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'interactive'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Component Map
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'ascii'}
              onClick={() => setMode('ascii')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'ascii'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Text Diagram
            </button>
          </div>
          {mode === 'ascii' && (
            <button
              type="button"
              onClick={handleCopyAscii}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E6EC] hover:border-[#94A3B8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy ASCII'}
            </button>
          )}
        </div>
      </div>

      {mode === 'ascii' ? (
        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-[#E2E6EC] flex items-center justify-between text-xs text-[#64748B]">
            <span className="font-medium text-[#0F172A]">Plain-Text Architecture Diagram</span>
            <span className="font-mono">UTF-8 box drawing · Phase 1 spec</span>
          </div>
          <pre className="p-5 sm:p-6 overflow-x-auto text-[12px] leading-[1.45] font-mono text-[#0F172A] bg-[#F8F9FB]">
            {ASCII_ARCHITECTURE_DIAGRAM}
          </pre>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Interactive Topology Canvas */}
          <div className="xl:col-span-8 bg-white border border-[#E2E6EC] rounded-lg p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
              <span>Select any component to inspect its runtime contracts and failure boundaries.</span>
              <span className="font-mono">Click node to inspect</span>
            </div>

            {/* Client -> Edge */}
            <div className="max-w-md mx-auto">{renderNodeButton('client')}</div>
            <div className="flex items-center justify-center gap-2 text-[11px] font-mono text-[#64748B]">
              <ArrowDown className="w-3.5 h-3.5 text-[#94A3B8]" />
              <span>HTTPS TLS 1.3 · User JWT (RS256) · AR / EN</span>
            </div>
            <div className="max-w-lg mx-auto">{renderNodeButton('gateway')}</div>

            {/* Core Split */}
            <div className="flex items-center justify-center gap-8 text-[11px] font-mono text-[#64748B]">
              <span className="inline-flex items-center gap-1">
                <ArrowDown className="w-3.5 h-3.5 text-[#94A3B8]" />
                Trading UI CRUD
              </span>
              <span className="inline-flex items-center gap-1">
                <ArrowDown className="w-3.5 h-3.5 text-[#94A3B8]" />
                /api/v1/ai/*
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-stretch">
              <div className="md:col-span-5">{renderNodeButton('spring-api')}</div>
              <div className="md:col-span-1 flex md:flex-col items-center justify-center gap-1 py-1 text-[10px] font-mono text-[#1E40AF]">
                <ArrowLeft className="w-4 h-4 hidden md:block" />
                <ArrowRight className="w-4 h-4 md:hidden rotate-90" />
                <span className="text-center leading-tight">RS256 HTTP</span>
              </div>
              <div className="md:col-span-5">{renderNodeButton('ai-service')}</div>
            </div>

            {/* Data Layer */}
            <div className="grid grid-cols-1 md:grid-cols-11 gap-3 pt-1">
              <div className="md:col-span-5 space-y-2">
                <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono text-[#64748B]">
                  <ArrowDown className="w-3.5 h-3.5 text-[#94A3B8]" />
                  <span>JPA Read/Write only</span>
                </div>
                {renderNodeButton('trading-db', true)}
                <p className="text-[11px] text-[#B91C1C] leading-snug px-1">
                  Hard boundary: no DB credentials or network route from Python AI.
                </p>
              </div>

              <div className="hidden md:flex md:col-span-1 items-center justify-center">
                <div className="h-full border-r border-dashed border-[#FCA5A5]" aria-hidden="true" />
              </div>

              <div className="md:col-span-5 space-y-2">
                <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono text-[#64748B]">
                  <ArrowDown className="w-3.5 h-3.5 text-[#94A3B8]" />
                  <span>Vector + Keyword + Cache</span>
                </div>
                <div className="grid grid-cols-1 gap-3">
                  {renderNodeButton('ai-store')}
                  {renderNodeButton('redis')}
                  {renderNodeButton('llm-providers')}
                </div>
              </div>
            </div>
          </div>

          {/* Right Specification Inspector */}
          <aside className="xl:col-span-4 bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5 xl:sticky xl:top-20">
            <div className="border-b border-[#E2E6EC] pb-4">
              <div className="text-xs text-[#64748B] flex items-center gap-2">
                <span>{selectedNode.trustZone}</span>
                <span aria-hidden="true">·</span>
                <span className="uppercase">{selectedNode.layer}</span>
              </div>
              <h2 className="mt-1.5 text-lg font-semibold text-[#0F172A]">{selectedNode.label}</h2>
              <div className="mt-1 text-xs font-mono text-[#1E40AF]">{selectedNode.runtime}</div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#0F172A]">Responsibility</h3>
              <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">
                {selectedNode.responsibility}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#0F172A]">Key Interfaces &amp; Contracts</h3>
              <ul className="mt-2 space-y-1.5">
                {selectedNode.contracts.map((contract) => (
                  <li
                    key={contract}
                    className="text-xs font-mono text-[#0F172A] bg-[#F8F9FB] px-2.5 py-2 rounded border border-[#E2E6EC] break-all"
                  >
                    {contract}
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-3 border-t border-[#E2E6EC]">
              <h3 className="text-xs font-semibold text-[#B45309]">Failure Mode &amp; Mitigation</h3>
              <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
                {selectedNode.failureMode}
              </p>
            </div>

            {selectedNode.hardRule && (
              <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C]">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  Non-Negotiable Invariant
                </div>
                <p className="mt-1 text-xs text-[#7F1D1D] leading-relaxed">
                  {selectedNode.hardRule}
                </p>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Key Architectural Decisions Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Service Separation', value: '2 Services', note: 'Java 21 domain · Python 3.12 AI' },
          { label: 'Agent Step Ceiling', value: 'Max 5 steps', note: '2 retries w/ jitter · hard timeout' },
          { label: 'Refusal Confidence', value: '>= 0.55', note: 'Reranker floor before synthesis' },
          { label: 'Per-User Auth Scope', value: 'ai:read', note: 'RS256 JWT sub enforced in Java' },
        ].map((item) => (
          <div key={item.label} className="bg-white border border-[#E2E6EC] rounded-lg p-4">
            <div className="text-xs text-[#64748B]">{item.label}</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#0F172A]">
              {item.value}
            </div>
            <div className="mt-1 text-xs text-[#64748B]">{item.note}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
