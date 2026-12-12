import { ArrowDownLeft, ArrowUpRight, Crosshair, Loader2, Minus, Plus, X } from 'lucide-react';
import {
  useAnalyzeImpactMutation,
  useGetNodeInspectorQuery,
  useLazyGetNodeNeighborsQuery,
} from '../../store/api.ts';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import {
  applyExpandedNeighbors,
  applyImpactResult,
  collapseNodeNeighbors,
  selectNode,
  triggerCenterSelected,
} from '../../store/uiSlice.ts';

export function ComponentInspector({
  allEdges,
  clusterRootIds,
}: {
  allEdges: Array<{ id: string; source: string; target: string }>;
  clusterRootIds: string[];
}) {
  const dispatch = useAppDispatch();
  const { selectedNodeId, selectedEdge, impactDepth } = useAppSelector((s) => s.ui);

  const { data, isFetching, error } = useGetNodeInspectorQuery(selectedNodeId ?? '', {
    skip: !selectedNodeId,
  });

  const [triggerAnalyzeImpact, { isLoading: analyzing }] = useAnalyzeImpactMutation();
  const [fetchNeighbors, { isFetching: expanding }] = useLazyGetNodeNeighborsQuery();

  if (!selectedNodeId) return null;

  if (isFetching && !data) {
    return (
      <aside className="flex w-88 shrink-0 items-center justify-center border-l border-white/[0.08] bg-[#0B0B0D]">
        <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
      </aside>
    );
  }

  if (error || !data) {
    return (
      <aside className="flex w-88 shrink-0 flex-col justify-center border-l border-white/[0.08] bg-[#0B0B0D] p-5 text-xs text-[#F29A9F]">
        Unable to load component details.
      </aside>
    );
  }

  const { node, incomingRelationships, outgoingRelationships, connectedComponents, quickImpact } =
    data;

  const riskTone =
    quickImpact.riskLevel === 'High'
      ? 'text-[#E06C75]'
      : quickImpact.riskLevel === 'Medium'
        ? 'text-[#E5B85C]'
        : 'text-[#58C4B8]';

  async function handleAnalyzeImpact() {
    const res = await triggerAnalyzeImpact({
      nodeId: node.id,
      maxDepth: impactDepth,
      includeExplanation: true,
    }).unwrap();
    dispatch(applyImpactResult(res));
  }

  async function handleExpandNeighbors() {
    const res = await fetchNeighbors(node.id).unwrap();
    dispatch(
      applyExpandedNeighbors({
        nodes: res.nodes,
        edges: res.edges,
        centerId: node.id,
      })
    );
  }

  function handleCollapseNeighbors() {
    const directNeighborIds = allEdges
      .filter((e) => e.source === node.id || e.target === node.id)
      .map((e) => (e.source === node.id ? e.target : e.source))
      .filter((id) => !clusterRootIds.includes(id));
    dispatch(collapseNodeNeighbors({ targetId: node.id, removeIds: directNeighborIds }));
  }

  return (
    <aside className="flex w-88 shrink-0 flex-col overflow-hidden border-l border-white/[0.08] bg-[#0B0B0D]">
      <div className="space-y-3 border-b border-white/[0.08] px-5 pt-4 pb-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-zinc-500">
            Component inspector
          </span>
          <button
            type="button"
            onClick={() => dispatch(selectNode(null))}
            title="Close inspector"
            className="p-1 text-zinc-500 transition hover:text-zinc-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div>
          <h2
            className="truncate font-mono text-[15px] font-semibold tracking-tight text-zinc-100"
            title={node.name}
          >
            {node.name}
          </h2>
          <div className="mt-1 flex items-center gap-2 text-[12px]">
            <span className="text-zinc-400">{node.type}</span>
            <span className="text-zinc-700">·</span>
            <span className={`font-mono font-medium ${riskTone}`}>
              {quickImpact.riskScore} · {quickImpact.riskLevel}
            </span>
          </div>
          {(node.domain || node.owner) && (
            <p className="mt-1 text-[11.5px] text-zinc-500">
              {[node.domain, node.owner].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>

        <p className="text-[12px] leading-relaxed text-zinc-400">{node.description}</p>

        {selectedEdge && (
          <div className="border-l-2 border-zinc-400 pl-3 text-[11.5px]">
            <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Selected relationship
            </div>
            <div className="mt-0.5 font-mono text-zinc-200">
              {selectedEdge.sourceName} [{selectedEdge.type}] {selectedEdge.targetName}
            </div>
          </div>
        )}

        <div className="space-y-2 pt-1">
          <button
            type="button"
            disabled={analyzing}
            onClick={handleAnalyzeImpact}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-zinc-100 px-3 py-2 text-[12.5px] font-medium text-zinc-950 transition hover:bg-white disabled:opacity-50"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Analyzing impact...
              </>
            ) : (
              `Analyze impact (${impactDepth}-hop)`
            )}
          </button>

          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            <button
              type="button"
              disabled={expanding}
              onClick={handleExpandNeighbors}
              title="Expand direct dependencies"
              className="inline-flex items-center justify-center gap-1 rounded-md border border-white/[0.1] bg-transparent px-2 py-1.5 font-medium text-zinc-300 transition hover:bg-white/[0.05] hover:text-zinc-100 disabled:opacity-45"
            >
              <Plus className="h-3 w-3" />
              Expand
            </button>
            <button
              type="button"
              onClick={handleCollapseNeighbors}
              className="inline-flex items-center justify-center gap-1 rounded-md border border-white/[0.1] bg-transparent px-2 py-1.5 text-zinc-400 transition hover:bg-white/[0.05] hover:text-zinc-200"
            >
              <Minus className="h-3 w-3" />
              Collapse
            </button>
            <button
              type="button"
              onClick={() => dispatch(triggerCenterSelected())}
              className="inline-flex items-center justify-center gap-1 rounded-md border border-white/[0.1] bg-transparent px-2 py-1.5 text-zinc-300 transition hover:bg-white/[0.05] hover:text-zinc-100"
            >
              <Crosshair className="h-3 w-3" />
              Center
            </button>
          </div>
        </div>
      </div>

      {/* Minimal 2-col impact summary */}
      <div className="grid grid-cols-2 border-b border-white/[0.08] px-5 py-3 text-xs">
        <div>
          <span className="font-mono text-sm font-semibold text-zinc-100">
            {quickImpact.affectedCount}
          </span>
          <span className="ml-2 text-[11.5px] text-zinc-500">Affected</span>
        </div>
        <div>
          <span className="font-mono text-sm font-semibold text-zinc-100">
            {quickImpact.reliedOnCount}
          </span>
          <span className="ml-2 text-[11.5px] text-zinc-500">Relied-on</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 text-xs">
        <section>
          <h3 className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-500">
            <ArrowDownLeft className="h-3 w-3 text-zinc-400" />
            Incoming ({incomingRelationships.length})
          </h3>
          {incomingRelationships.length === 0 ? (
            <p className="text-zinc-600">None</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {incomingRelationships.map(({ edge, sourceNode }) => (
                <button
                  key={edge.id}
                  type="button"
                  onClick={() => dispatch(selectNode(sourceNode.id))}
                  className="flex w-full items-center justify-between gap-2 py-2.5 text-left transition hover:text-zinc-100"
                >
                  <div className="min-w-0">
                    <div className="truncate font-mono text-[12px] text-zinc-200">
                      {sourceNode.name}
                    </div>
                    <div className="text-[11px] text-zinc-500">{sourceNode.type}</div>
                  </div>
                  <span className="shrink-0 font-mono text-[10.5px] text-zinc-400">
                    {edge.type}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="border-t border-white/[0.08] pt-4">
          <h3 className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-500">
            <ArrowUpRight className="h-3 w-3 text-zinc-400" />
            Outgoing ({outgoingRelationships.length})
          </h3>
          {outgoingRelationships.length === 0 ? (
            <p className="text-zinc-600">None</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {outgoingRelationships.map(({ edge, targetNode }) => (
                <button
                  key={edge.id}
                  type="button"
                  onClick={() => dispatch(selectNode(targetNode.id))}
                  className="flex w-full items-center justify-between gap-2 py-2.5 text-left transition hover:text-zinc-100"
                >
                  <div className="min-w-0">
                    <div className="truncate font-mono text-[12px] text-zinc-200">
                      {targetNode.name}
                    </div>
                    <div className="text-[11px] text-zinc-500">{targetNode.type}</div>
                  </div>
                  <span className="shrink-0 font-mono text-[10.5px] text-zinc-400">
                    {edge.type}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="border-t border-white/[0.08] pt-4">
          <h3 className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-500">
            Connected ({connectedComponents.length})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {connectedComponents.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => dispatch(selectNode(c.id))}
                className="rounded border border-white/[0.1] bg-transparent px-2 py-1 font-mono text-[11px] text-zinc-300 transition hover:bg-white/[0.05] hover:text-white"
              >
                {c.name}
              </button>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
}
