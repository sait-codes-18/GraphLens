import { Code2, X } from 'lucide-react';
import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import {
  clearHighlights,
  selectNode,
  setExplorerRightPanel,
} from '../../store/uiSlice.ts';

export function QueryAssistantPanel() {
  const dispatch = useAppDispatch();
  const latestNLQuery = useAppSelector((s) => s.ui.latestNLQuery);
  const [showCypher, setShowCypher] = useState(true);

  if (!latestNLQuery) return null;

  return (
    <aside className="flex w-88 shrink-0 flex-col overflow-hidden border-l border-white/[0.08] bg-[#0B0B0D]">
      <div className="space-y-2 border-b border-white/[0.08] px-5 pt-4 pb-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-zinc-500">
            Query assistant
          </span>
          <button
            type="button"
            onClick={() => {
              dispatch(clearHighlights());
              dispatch(setExplorerRightPanel('none'));
            }}
            title="Close query assistant"
            className="p-1 text-zinc-500 transition hover:text-zinc-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <h2 className="text-[13px] font-semibold leading-snug text-zinc-100">
          {latestNLQuery.question}
        </h2>

        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span className="text-emerald-400/90">
            Read-only ({latestNLQuery.executionTimeMs} ms)
          </span>
          <span className="text-zinc-700">·</span>
          <span className="text-zinc-500">
            {latestNLQuery.aiProvider === 'anthropic' ? 'Claude AI' : 'Schema fallback'}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 text-xs">
        <section className="space-y-1.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-500">
            Explanation
          </div>
          <p className="text-[12px] leading-relaxed text-zinc-300">
            {latestNLQuery.explanation}
          </p>
          {latestNLQuery.aiNotice && (
            <p className="pt-1 text-[11.5px] text-zinc-500">{latestNLQuery.aiNotice}</p>
          )}
        </section>

        <section className="space-y-1.5 border-t border-white/[0.08] pt-4">
          <button
            type="button"
            onClick={() => setShowCypher((v) => !v)}
            className="flex w-full items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-500 hover:text-zinc-300"
          >
            <span className="inline-flex items-center gap-1.5">
              <Code2 className="h-3 w-3 text-zinc-400" />
              Cypher query
            </span>
            <span>{showCypher ? 'Hide' : 'Show'}</span>
          </button>
          {showCypher && (
            <pre className="overflow-x-auto whitespace-pre-wrap rounded border border-white/[0.08] bg-[#121216] p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
              {latestNLQuery.cypher}
            </pre>
          )}
        </section>

        <section className="space-y-2 border-t border-white/[0.08] pt-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-500">
            Matched components ({latestNLQuery.nodes.length})
          </div>
          {latestNLQuery.nodes.length === 0 ? (
            <p className="text-zinc-500">No matching nodes returned.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {latestNLQuery.nodes.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => dispatch(selectNode(node.id))}
                  className="flex w-full items-center justify-between gap-2 py-2.5 text-left transition hover:text-zinc-100"
                >
                  <span className="truncate font-mono text-[12px] text-zinc-200">
                    {node.name}
                  </span>
                  <span className="shrink-0 text-[11px] text-zinc-500">
                    {node.type}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
