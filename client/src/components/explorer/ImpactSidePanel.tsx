import { useState } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import {
  clearHighlights,
  highlightConnectedIds,
  selectNode,
  setActiveView,
  setExplorerRightPanel,
} from '../../store/uiSlice.ts';

export function ImpactSidePanel() {
  const dispatch = useAppDispatch();
  const latestImpact = useAppSelector((s) => s.ui.latestImpact);
  const [tab, setTab] = useState<'overview' | 'affected' | 'paths'>('overview');

  if (!latestImpact) return null;

  const directCount = latestImpact.affectedComponents.filter((c) => c.hopDistance === 1).length;
  const indirectCount = latestImpact.totalImpacted - directCount;
  const highCritCount = latestImpact.affectedComponents.filter(
    (c) => c.node.criticality === 'high'
  ).length;

  const riskColor =
    latestImpact.riskLevel === 'High'
      ? 'text-[#E06C75]'
      : latestImpact.riskLevel === 'Medium'
        ? 'text-[#E5B85C]'
        : 'text-[#58C4B8]';

  return (
    <aside className="flex w-88 shrink-0 flex-col overflow-hidden border-l border-white/[0.08] bg-[#0B0B0D]">
      {/* Header */}
      <div className="space-y-2 px-5 pt-4 pb-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-zinc-500">
            Impact analysis · {latestImpact.maxDepth}-hop
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => dispatch(setActiveView('impact'))}
              title="Open full impact matrix"
              className="p-1 text-zinc-500 transition hover:text-zinc-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                dispatch(clearHighlights());
                dispatch(setExplorerRightPanel('inspector'));
              }}
              title="Close impact view"
              className="p-1 text-zinc-500 transition hover:text-zinc-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <h2 className="truncate font-mono text-[15px] font-semibold tracking-tight text-zinc-100">
          {latestImpact.target.name}
        </h2>

        <div className="flex items-center gap-2 text-[12px]">
          <span className="text-zinc-400">{latestImpact.target.type}</span>
          <span className="text-zinc-700">·</span>
          <span className={`font-mono font-medium ${riskColor}`}>
            {latestImpact.riskScore} · {latestImpact.riskLevel}
          </span>
        </div>
      </div>

      {/* Borderless 3-Column Metrics Strip */}
      <div className="grid grid-cols-3 border-y border-white/[0.08] px-5 py-3">
        <div>
          <div className="font-mono text-base font-semibold text-zinc-100">
            {latestImpact.totalImpacted}
          </div>
          <div className="text-[11px] text-zinc-500">Affected</div>
        </div>
        <div>
          <div className="font-mono text-base font-semibold text-[#E06C75]">
            {highCritCount}
          </div>
          <div className="text-[11px] text-zinc-500">High crit.</div>
        </div>
        <div>
          <div className="font-mono text-base font-semibold text-zinc-100">
            {directCount}/{indirectCount}
          </div>
          <div className="text-[11px] text-zinc-500">Dir / Indir</div>
        </div>
      </div>

      {/* Clean Underline Tabs */}
      <div className="flex gap-5 border-b border-white/[0.08] px-5 text-xs">
        <button
          type="button"
          onClick={() => setTab('overview')}
          className={`border-b-2 py-2.5 font-medium transition ${
            tab === 'overview'
              ? 'border-zinc-100 text-zinc-100'
              : 'border-transparent text-zinc-500 hover:text-zinc-300'
          }`}
        >
          Overview
        </button>
        <button
          type="button"
          onClick={() => setTab('affected')}
          className={`border-b-2 py-2.5 font-medium transition ${
            tab === 'affected'
              ? 'border-zinc-100 text-zinc-100'
              : 'border-transparent text-zinc-500 hover:text-zinc-300'
          }`}
        >
          Affected ({latestImpact.affectedComponents.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('paths')}
          className={`border-b-2 py-2.5 font-medium transition ${
            tab === 'paths'
              ? 'border-zinc-100 text-zinc-100'
              : 'border-transparent text-zinc-500 hover:text-zinc-300'
          }`}
        >
          Paths ({latestImpact.dependencyPaths.length})
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 text-xs">
        {tab === 'overview' && latestImpact.explanation && (
          <>
            <section className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-500">
                  Assessment
                </span>
                <span className="font-mono text-[10px] text-zinc-600">
                  {latestImpact.explanation.aiProvider === 'anthropic'
                    ? 'Claude AI'
                    : 'Deterministic'}
                </span>
              </div>
              <p className="text-[12px] leading-relaxed text-zinc-300">
                {latestImpact.explanation.summary}
              </p>
            </section>

            <section className="space-y-2 border-t border-white/[0.08] pt-4">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#E06C75]">
                Key risks
              </h3>
              <ul className="space-y-2 text-[12px] text-zinc-400">
                {latestImpact.explanation.keyRisks.map((risk, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {risk}
                  </li>
                ))}
              </ul>
            </section>

            <section className="space-y-2 border-t border-white/[0.08] pt-4">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#58C4B8]">
                Safeguards
              </h3>
              <ul className="space-y-2 text-[12px] text-zinc-400">
                {latestImpact.explanation.recommendations.map((rec, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {rec}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        {tab === 'affected' && (
          <div className="divide-y divide-white/[0.06]">
            {latestImpact.affectedComponents.map((item) => (
              <button
                key={item.node.id}
                type="button"
                onClick={() => dispatch(selectNode(item.node.id))}
                className="flex w-full items-center justify-between gap-2 py-2.5 text-left transition hover:bg-white/[0.02]"
              >
                <div className="min-w-0">
                  <div className="truncate font-mono text-[12px] text-zinc-100">
                    {item.node.name}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    {item.node.type} · {item.relationshipTypes.join(' → ')}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                  +{item.hopDistance}h
                </span>
              </button>
            ))}
          </div>
        )}

        {tab === 'paths' && (
          <div className="divide-y divide-white/[0.06]">
            {latestImpact.dependencyPaths.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() =>
                  dispatch(
                    highlightConnectedIds({
                      nodeIds: p.nodeIds,
                      edgeIds: p.edgeIds,
                    })
                  )
                }
                className="flex w-full flex-col gap-1 py-2.5 text-left transition hover:bg-white/[0.02]"
              >
                <span className="font-mono text-[10px] uppercase text-zinc-500">
                  {p.direction === 'affected' ? 'Downstream' : 'Upstream'} · {p.hopDistance}h
                </span>
                <div className="flex flex-wrap items-center gap-1 font-mono text-[11px] text-zinc-300">
                  {p.nodeNames.map((name, nIdx) => (
                    <span key={nIdx} className="inline-flex items-center gap-1">
                      <span>{name}</span>
                      {nIdx < p.edgeTypes.length && (
                        <ArrowRight className="h-2.5 w-2.5 text-zinc-600" />
                      )}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Pinned Footer Action */}
      <div className="border-t border-white/[0.08] px-5 py-3">
        <button
          type="button"
          onClick={() => dispatch(setExplorerRightPanel('inspector'))}
          className="inline-flex items-center gap-1.5 text-[12px] text-zinc-400 transition hover:text-zinc-100"
        >
          <ArrowLeft className="h-3 w-3" />
          Return to component inspector
        </button>
      </div>
    </aside>
  );
}
