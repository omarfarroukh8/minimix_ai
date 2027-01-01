import { useState } from 'react';
import { ChevronDown, ChevronRight, FileCode2, Folder } from 'lucide-react';
import { MONOREPO_TREE, type TreeNode } from '../data/folderTree';

function collectDefaultExpanded(nodes: TreeNode[]): string[] {
  const paths: string[] = [];
  for (const node of nodes) {
    if (node.type === 'dir') {
      paths.push(node.path);
      if (node.children) {
        for (const child of node.children) {
          if (child.type === 'dir') paths.push(child.path);
        }
      }
    }
  }
  return paths;
}

export function FolderStructureView() {
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(collectDefaultExpanded(MONOREPO_TREE)),
  );
  const [selected, setSelected] = useState<TreeNode>(MONOREPO_TREE[1]);

  const toggleDir = (path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  const renderTree = (nodes: TreeNode[], depth = 0) => {
    return nodes.map((node) => {
      const isDir = node.type === 'dir';
      const isOpen = expanded.has(node.path);
      const isSelected = selected.path === node.path;
      const hasChildren = Boolean(node.children && node.children.length > 0);

      return (
        <div key={node.path}>
          <button
            type="button"
            onClick={() => {
              setSelected(node);
              if (isDir && hasChildren) toggleDir(node.path);
            }}
            style={{ paddingLeft: `${depth * 18 + 12}px` }}
            className={`w-full text-left pr-3 py-2 flex items-center gap-2 text-xs transition-colors cursor-pointer ${
              isSelected
                ? 'bg-[#EFF6FF] text-[#1E40AF] font-medium'
                : 'text-[#334155] hover:bg-[#F8F9FB]'
            }`}
          >
            <span className="w-4 h-4 flex items-center justify-center shrink-0 text-[#94A3B8]">
              {isDir && hasChildren ? (
                isOpen ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )
              ) : null}
            </span>
            {isDir ? (
              <Folder
                className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-[#1E40AF]' : 'text-[#64748B]'}`}
                aria-hidden="true"
              />
            ) : (
              <FileCode2
                className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-[#1E40AF]' : 'text-[#94A3B8]'}`}
                aria-hidden="true"
              />
            )}
            <span className="font-mono truncate">{node.name}</span>
          </button>

          {isDir && isOpen && node.children && (
            <div>{renderTree(node.children, depth + 1)}</div>
          )}
        </div>
      );
    });
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E6EC] pb-5 max-w-3xl">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A] text-balance">
          04. Monorepo Folder Structure
        </h1>
        <p className="mt-2 text-sm text-[#475569] leading-relaxed">
          Clean physical separation between the Java 21 Spring Boot domain backend, the Python 3.12
          AI service, the golden evaluation suite, and isolated Docker Compose networking.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E6EC] bg-[#F8F9FB] flex items-center justify-between text-xs">
            <span className="font-mono font-semibold text-[#0F172A]">minimix-ai/</span>
            <span className="text-[#64748B]">Click any folder or file to inspect</span>
          </div>
          <div className="py-2 divide-y divide-transparent">{renderTree(MONOREPO_TREE)}</div>
        </div>

        <aside className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4 lg:sticky lg:top-20">
          <div className="border-b border-[#E2E6EC] pb-4">
            <div className="text-xs text-[#64748B] flex items-center gap-2">
              <span>{selected.owner}</span>
              <span aria-hidden="true">·</span>
              <span>{selected.type === 'dir' ? 'Directory' : 'File'}</span>
            </div>
            <h2 className="mt-1.5 text-sm font-mono font-semibold text-[#0F172A] break-all">
              {selected.path}
            </h2>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#0F172A]">Primary Role</h3>
            <p className="mt-1 text-sm font-medium text-[#1E40AF]">{selected.role}</p>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#0F172A]">Design Contract</h3>
            <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">{selected.details}</p>
          </div>

          <div className="pt-4 border-t border-[#E2E6EC] text-xs text-[#64748B] space-y-1.5">
            <div className="font-semibold text-[#0F172A]">Boundary Check</div>
            <p className="leading-relaxed">
              Only files under <span className="font-mono text-[#0F172A]">services/trading-api</span>{' '}
              import JPA or hold <span className="font-mono text-[#0F172A]">trading_db</span>{' '}
              credentials. CI rejects any commit adding JDBC/psycopg trading URLs to{' '}
              <span className="font-mono text-[#0F172A]">services/ai-service</span>.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
