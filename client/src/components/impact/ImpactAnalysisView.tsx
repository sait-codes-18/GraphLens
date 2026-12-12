import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAnalyzeImpactMutation, useGetGraphQuery } from '../../store/api.ts';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import {
  applyImpactResult,
  isolateImpactSubgraph,
  selectNode,
  setActiveView,
  setImpactDepth,
} from '../../store/uiSlice.ts';

export function ImpactAnalysisView() {
  const dispatch = useAppDispatch();
  const { selectedNodeId, latestImpact, impactDepth } = useAppSelector((s) => s.ui);
  const { data: graphData } = useGetGraphQuery();
  const [analyzeImpact, { isLoading, error }] = useAnalyzeImpactMutation();
  const [targetId, setTargetId] = useState<string>(
    latestImpact?.target.id ?? selectedNodeId ?? 'fld-acct-balance'
  );
  const [activeTab, setActiveTab] = useState<'affected' | 'reliedOn' | 'paths'>('affected');

  useEffect(() => {
    if (selectedNodeId && (!latestImpact || latestImpact.target.id !== selectedNodeId)) {
      setTargetId(selectedNodeId);
    }
  }, [selectedNodeId, latestImpact]);

  useEffect(() => {
    if (!latestImpact && targetId) {
      void handleRunAnalysis(targetId, impactDepth);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleRunAnalysis(nodeId: string, depth: number) {
    if (!nodeId) return;
    const res = await analyzeImpact({
      nodeId,
      maxDepth: depth,
      includeExplanation: true,
    }).unwrap();
    dispatch(applyImpactResult(res));
    dispatch(setActiveView('impact'));
  }

  const nodes = graphData?.nodes ?? [];

  const riskTextTone = (level: string) =>
    level === 'High'
      ? 'text-[#E06C75]'
      : level === 'Medium'
        ? 'text-[#E5B85C]'
        : 'text-[#58C4B8]';

  return (
    <div className="flex-1 overflow-y-auto bg-[#0E0E11] px-8 py-7 space-y-8">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
            Impact analysis
          </h1>
          <p className="mt-1 text-[13px] text-zinc-400">
            Deterministic traversal of hop distance, downstream blast radius, upstream prerequisites, and risk score.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div className="flex flex-col gap-1">
            <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-500">
              Component
            </label>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-60 rounded-md border border-white/[0.1] bg-[#141418] px-3 py-2 text-[12.5px] text-zinc-100 focus:border-white/25 focus:outline-none"
            >
              {nodes.map((n) => (
                <option key={n.id} value={n.id} className="bg-[#141418]">
                  {n.name} ({n.type})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-500">
              Max depth
            </label>
            <select
              value={impactDepth}
              onChange={(e) => dispatch(setImpactDepth(Number(e.target.value)))}
              className="rounded-md border border-white/[0.1] bg-[#141418] px-3 py-2 text-[12.5px] text-zinc-100 focus:border-white/25 focus:outline-none"
            >
              {[1, 2, 3, 4, 5, 6].map((d) => (
                <option key={d} value={d} className="bg-[#141418]">
                  {d} {d === 1 ? 'hop' : 'hops'} {d === 4 ? '(default)' : ''}
                </option>
              ))}
            </select>
          </div>

          {latestImpact && (
            <button
              type="button"
              onClick={() => dispatch(isolateImpactSubgraph(latestImpact))}
              className="rounded-md border border-white/[0.12] bg-transparent px-3.5 py-2 text-[12.5px] font-medium text-zinc-200 transition hover:bg-white/[0.05]"
            >
              Visualize in graph
            </button>
          )}

          <button
            type="button"
            disabled={isLoading || !targetId}
            onClick={() => void handleRunAnalysis(targetId, impactDepth)}
            className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-4 py-2 text-[12.5px] font-medium text-zinc-950 transition hover:bg-white disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Analyzing
              </>
            ) : (
              'Analyze impact'
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded border border-[#E06C75]/35 bg-[#E06C75]/10 p-3 text-xs text-[#F29A9F]">
          Failed to run impact analysis. Ensure the selected node exists in the active graph.
        </div>
      )}

      {latestImpact && (
        <>
          {/* Borderless 4-Column Summary Row */}
          <div className="grid grid-cols-2 gap-6 border-b border-white/[0.08] pb-7 sm:grid-cols-4">
            <div>
              <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
                Selected component
              </div>
              <div className="mt-1.5 truncate font-mono text-lg font-semibold text-zinc-100">
                {latestImpact.target.name}
              </div>
              <div className="mt-0.5 text-[12px] text-zinc-500">
                {latestImpact.target.type}
              </div>
            </div>

            <div>
              <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
                Total affected
              </div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-zinc-100">
                {latestImpact.totalImpacted}
              </div>
              <div className="mt-0.5 text-[12px] text-zinc-500">
                Within {latestImpact.maxDepth} hops downstream
              </div>
            </div>

            <div>
              <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
                Relied-on upstream
              </div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-zinc-100">
                {latestImpact.totalReliedOn}
              </div>
              <div className="mt-0.5 text-[12px] text-zinc-500">
                Direct & indirect prerequisites
              </div>
            </div>

            <div>
              <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
                Risk classification
              </div>
              <div
                className={`mt-1.5 font-mono text-2xl font-semibold tracking-tight ${riskTextTone(latestImpact.riskLevel)}`}
              >
                {latestImpact.riskScore} · {latestImpact.riskLevel}
              </div>
              <div className="mt-0.5 text-[12px] text-zinc-500">
                {latestImpact.riskBreakdown.affectedApplications} apps ·{' '}
                {latestImpact.riskBreakdown.affectedBusinessRules} rules
              </div>
            </div>
          </div>

          {/* Open 2-Column Assessment + Deterministic Breakdown */}
          <div className="grid grid-cols-1 gap-10 border-b border-white/[0.08] pb-8 lg:grid-cols-3">
            <div className="space-y-5 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-medium text-zinc-100">
                  Impact explanation
                </h2>
                <span className="font-mono text-[11px] text-zinc-500">
                  {latestImpact.explanation?.aiProvider === 'anthropic'
                    ? 'Claude AI'
                    : 'Deterministic'}
                </span>
              </div>

              {latestImpact.explanation && (
                <>
                  <p className="text-[13px] leading-relaxed text-zinc-300">
                    {latestImpact.explanation.summary}
                  </p>

                  <div className="grid grid-cols-1 gap-8 border-t border-white/[0.06] pt-5 md:grid-cols-2">
                    <div>
                      <h3 className="mb-2.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#E06C75]">
                        Key risks
                      </h3>
                      <ul className="space-y-2 text-[12.5px] leading-relaxed text-zinc-400">
                        {latestImpact.explanation.keyRisks.map((risk, i) => (
                          <li key={i}>{risk}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h3 className="mb-2.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#58C4B8]">
                        Safeguards
                      </h3>
                      <ul className="space-y-2 text-[12.5px] leading-relaxed text-zinc-400">
                        {latestImpact.explanation.recommendations.map((rec, i) => (
                          <li key={i}>{rec}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="space-y-4 lg:border-l lg:border-white/[0.08] lg:pl-8">
              <h2 className="text-[15px] font-medium text-zinc-100">
                Deterministic breakdown
              </h2>
              <div className="divide-y divide-white/[0.06] border-t border-white/[0.06] font-mono text-[12px]">
                <div className="flex justify-between py-2.5">
                  <span className="text-zinc-500">Hop distance score</span>
                  <span className="text-zinc-200">
                    +{latestImpact.riskBreakdown.baseHopScore}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-zinc-500">Type weight bonus</span>
                  <span className="text-zinc-200">
                    +{latestImpact.riskBreakdown.typeImpactBonus}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-zinc-500">Criticality bonus</span>
                  <span className="text-zinc-200">
                    +{latestImpact.riskBreakdown.criticalityBonus}
                  </span>
                </div>
                <div className="flex justify-between py-2.5 font-semibold text-zinc-100">
                  <span>Final score</span>
                  <span className={riskTextTone(latestImpact.riskLevel)}>
                    {latestImpact.riskScore} · {latestImpact.riskLevel}
                  </span>
                </div>
              </div>
              <p className="text-[11.5px] leading-relaxed text-zinc-500">
                {latestImpact.riskBreakdown.formulaSummary}
              </p>
            </div>
          </div>

          {/* Hairline Tabbed Dependency Tables */}
          <div className="space-y-4">
            <div className="flex gap-6 border-b border-white/[0.08] text-[13px]">
              <button
                type="button"
                onClick={() => setActiveTab('affected')}
                className={`border-b-2 pb-2.5 font-medium transition ${
                  activeTab === 'affected'
                    ? 'border-zinc-100 text-zinc-100'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                Affected components ({latestImpact.affectedComponents.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('reliedOn')}
                className={`border-b-2 pb-2.5 font-medium transition ${
                  activeTab === 'reliedOn'
                    ? 'border-zinc-100 text-zinc-100'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                Relied-on components ({latestImpact.reliedOnComponents.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('paths')}
                className={`border-b-2 pb-2.5 font-medium transition ${
                  activeTab === 'paths'
                    ? 'border-zinc-100 text-zinc-100'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                Dependency paths ({latestImpact.dependencyPaths.length})
              </button>
            </div>

            {activeTab === 'affected' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="border-b border-white/[0.08] font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
                    <tr>
                      <th className="py-2.5 pr-4 font-normal">Hop</th>
                      <th className="py-2.5 pr-4 font-normal">Component</th>
                      <th className="py-2.5 pr-4 font-normal">Type</th>
                      <th className="py-2.5 pr-4 font-normal">Dependency chain</th>
                      <th className="py-2.5 text-right font-normal">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] border-b border-white/[0.06] text-[12.5px]">
                    {latestImpact.affectedComponents.map((item) => (
                      <tr key={item.node.id} className="transition hover:bg-white/[0.02]">
                        <td className="py-3 pr-4 font-mono text-zinc-300">
                          +{item.hopDistance}h
                        </td>
                        <td className="py-3 pr-4 font-mono font-medium text-zinc-100">
                          {item.node.name}
                        </td>
                        <td className="py-3 pr-4 text-zinc-400">{item.node.type}</td>
                        <td className="py-3 pr-4 font-mono text-[11.5px] text-zinc-500">
                          {item.pathNames.join(' → ')}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              dispatch(selectNode(item.node.id));
                              dispatch(setActiveView('explorer'));
                            }}
                            className="font-medium text-zinc-200 transition hover:text-white"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'reliedOn' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="border-b border-white/[0.08] font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
                    <tr>
                      <th className="py-2.5 pr-4 font-normal">Hop</th>
                      <th className="py-2.5 pr-4 font-normal">Component</th>
                      <th className="py-2.5 pr-4 font-normal">Type</th>
                      <th className="py-2.5 pr-4 font-normal">Path</th>
                      <th className="py-2.5 text-right font-normal">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] border-b border-white/[0.06] text-[12.5px]">
                    {latestImpact.reliedOnComponents.map((item) => (
                      <tr key={item.node.id} className="transition hover:bg-white/[0.02]">
                        <td className="py-3 pr-4 font-mono text-zinc-300">
                          +{item.hopDistance}h
                        </td>
                        <td className="py-3 pr-4 font-mono font-medium text-zinc-100">
                          {item.node.name}
                        </td>
                        <td className="py-3 pr-4 text-zinc-400">{item.node.type}</td>
                        <td className="py-3 pr-4 font-mono text-[11.5px] text-zinc-500">
                          {item.pathNames.join(' → ')}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              dispatch(selectNode(item.node.id));
                              dispatch(setActiveView('explorer'));
                            }}
                            className="font-medium text-zinc-200 transition hover:text-white"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'paths' && (
              <div className="divide-y divide-white/[0.06] border-b border-white/[0.06]">
                {latestImpact.dependencyPaths.map((p, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center gap-2 py-3 text-[12px]"
                  >
                    <span className="font-mono text-[10.5px] uppercase tracking-wider text-zinc-500">
                      {p.direction === 'affected' ? 'Downstream' : 'Upstream'} · {p.hopDistance}h
                    </span>
                    <span className="font-mono text-zinc-200">
                      {p.nodeNames.join(' → ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
