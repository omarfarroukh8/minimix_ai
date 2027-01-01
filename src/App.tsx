import { useState } from 'react';
import {
  Check,
  Copy,
  FileCode2,
  GitBranch,
  Layers,
  Menu,
  Scale,
  ShieldAlert,
  Terminal,
  X,
} from 'lucide-react';
import { ArchitectureView } from './components/ArchitectureView';
import { DataFlowView } from './components/DataFlowView';
import { TechChoicesView } from './components/TechChoicesView';
import { FolderStructureView } from './components/FolderStructureView';
import { ContractsRisksView } from './components/ContractsRisksView';
import { Phase2View } from './components/Phase2View';
import { ASCII_ARCHITECTURE_DIAGRAM } from './data/architecture';

type SectionId = 'phase2' | 'architecture' | 'data-flow' | 'tech-choices' | 'folders' | 'contracts';

const NAV_ITEMS: Array<{
  id: SectionId;
  label: string;
  shortTitle: string;
  icon: typeof Layers;
}> = [
  { id: 'phase2', label: 'Live Slice (P2 + P3)', shortTitle: 'Live Slice: P2 + P3', icon: Terminal },
  { id: 'architecture', label: 'Architecture', shortTitle: '01. Architecture', icon: Layers },
  { id: 'data-flow', label: 'Data Flow', shortTitle: '02. Data Flow', icon: GitBranch },
  { id: 'tech-choices', label: 'Tech Choices', shortTitle: '03. Tech Choices', icon: Scale },
  { id: 'folders', label: 'Folder Structure', shortTitle: '04. Folder Structure', icon: FileCode2 },
  { id: 'contracts', label: 'Contracts & Risks', shortTitle: '05. Contracts & Risks', icon: ShieldAlert },
];

export default function App() {
  const [activeSection, setActiveSection] = useState<SectionId>('phase2');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [copiedSpec, setCopiedSpec] = useState(false);
  const [approved, setApproved] = useState(true);

  const currentNav = NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];

  const handleCopyBrief = async () => {
    const summary = [
      'MiniMix AI — Phase 1 Architecture Summary',
      'Status: Awaiting approval before Phase 2 implementation',
      '',
      ASCII_ARCHITECTURE_DIAGRAM,
      '',
      'Next step: Approve Phase 1 to begin Phase 2 (FastAPI skeleton, bounded agent, get_position + list_trades, Spring Boot RS256 internal API, structured logging & tests).',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedSpec(true);
      window.setTimeout(() => setCopiedSpec(false), 1800);
    } catch {
      setCopiedSpec(false);
    }
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'phase2':
        return <Phase2View />;
      case 'architecture':
        return <ArchitectureView />;
      case 'data-flow':
        return <DataFlowView />;
      case 'tech-choices':
        return <TechChoicesView />;
      case 'folders':
        return <FolderStructureView />;
      case 'contracts':
        return <ContractsRisksView />;
    }
  };

  const selectSection = (id: SectionId) => {
    setActiveSection(id);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] text-[#0F172A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white border-r border-[#E2E6EC] sticky top-0 h-screen">
        <div className="h-14 px-6 border-b border-[#E2E6EC] flex items-center">
          <span className="text-base font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
            MiniMix AI
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Blueprint sections">
          <div className="px-3 pb-2 text-xs text-[#64748B]">Phase 1 Blueprint</div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeSection;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#EFF6FF] text-[#1E40AF] font-semibold'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8F9FB] font-medium'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.shortTitle}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2E6EC] space-y-2.5">
          <div className="text-xs text-[#64748B] leading-relaxed">
            <div className="font-semibold text-[#0F172A]">Phase 3 Active</div>
            <p className="mt-1">
              Hybrid RAG live with <span className="font-mono text-[#0F172A]">MOCK_LOCAL</span>{' '}
              embedder &amp; 6 <span className="font-mono text-[#0F172A]">SAMPLE</span> docs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setApproved((prev) => !prev)}
            className={`w-full px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
              approved
                ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                : 'bg-white text-[#0F172A] border-[#E2E6EC] hover:border-[#94A3B8]'
            }`}
          >
            {approved ? 'Phase 1 Approved' : 'Review Phase 1'}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full border-r border-[#E2E6EC] flex flex-col">
            <div className="h-14 px-5 border-b border-[#E2E6EC] flex items-center justify-between">
              <span className="text-base font-bold tracking-tight text-[#0F172A]">MiniMix AI</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
                className="p-2 text-[#475569] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.id === activeSection;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectSection(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-md transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EFF6FF] text-[#1E40AF] font-semibold'
                        : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8F9FB]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.shortTitle}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E2E6EC] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 -ml-1.5 text-[#475569] hover:text-[#0F172A] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="font-semibold text-[#0F172A] lg:hidden whitespace-nowrap shrink-0">
                MiniMix AI
              </span>
              <span className="text-[#64748B] hidden sm:inline whitespace-nowrap shrink-0">
                Phase 1 Blueprint
              </span>
              <span className="text-[#CBD5E1] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-[#0F172A] truncate">{currentNav.label}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyBrief}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1E40AF] hover:bg-[#1E3A8A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedSpec ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSpec ? 'Spec Copied' : 'Copy Summary'}</span>
          </button>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-8">
          {renderSection()}
        </main>
      </div>
    </div>
  );
}
