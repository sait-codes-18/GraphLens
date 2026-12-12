import { ArrowRight, Loader2 } from 'lucide-react';
import {
  useAnalyzeImpactMutation,
  useGetDashboardQuery,
  useRunNaturalLanguageQueryMutation,
} from '../../store/api.ts';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import {
  applyImpactResult,
  applyNLQueryResult,
  selectNode,
  setActiveView,
} from '../../store/uiSlice.ts';

export function DashboardView() {
  const dispatch = useAppDispatch();
  const impactDepth = useAppSelector((s) => s.ui.impactDepth);
  const { data, isLoading, error } = useGetDashboardQuery();
  const [analyzeImpact, { isLoading: runningImpact }] = useAnalyzeImpactMutation();
  const [runNLQ, { isLoading: runningNLQ }] = useRunNaturalLanguageQueryMutation();

  if (isLoading && !data) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#0E0E11]">
        <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex-1 bg-[#0E0E11] p-8">
        <div className="rounded border border-[#E06C75]/35 bg-[#E06C75]/10 p-4 text-xs text-[#F29A9F]">
          Unable to load dashboard summary. Check your active data source connection.
        </div>
      </div>
    );
  }

  const statCards = [
    { label: 'APPLICATIONS', value: data.counts.applications },
    { label: 'PROGRAMS', value: data.counts.programs },
    { label: 'TABLES', value: data.counts.tables },
    { label: 'FIELDS', value: data.counts.fields },
    { label: 'RELATIONSHIPS', value: data.totalRelationships },
  ];

  async function handleAnalyzeComponent(nodeId: string) {
    const res = await analyzeImpact({
      nodeId,
      maxDepth: impactDepth,
      includeExplanation: true,
    }).unwrap();
    dispatch(applyImpactResult(res));
    dispatch(setActiveView('explorer'));
  }

  async function handleQuickNLQ(question: string) {
    const res = await runNLQ({ question }).unwrap();
    dispatch(applyNLQueryResult(res));
  }

  const riskTextTone = (level: string) =>
    level === 'High'
      ? 'text-[#E06C75]'
      : level === 'Medium'
        ? 'text-[#E5B85C]'
        : 'text-[#58C4B8]';

  return (
    <div className="flex-1 overflow-y-auto bg-[#0E0E11] px-8 py-7 space-y-8">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
              System overview
            </h1>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
              {data.sourceType.toUpperCase()}
            </span>
          </div>
          <p className="mt-1 text-[13px] text-zinc-400">
            {data.sourceName} — {data.totalNodes} components ({data.counts.businessRules} business rules
            {data.counts.other > 0 ? `, ${data.counts.other} external services` : ''}) and{' '}
            {data.totalRelationships} relationships.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => dispatch(setActiveView('sources'))}
            className="rounded-md border border-white/[0.12] bg-transparent px-3.5 py-2 text-[12.5px] font-medium text-zinc-200 transition hover:bg-white/[0.05]"
          >
            Data sources
          </button>
          <button
            type="button"
            onClick={() => dispatch(setActiveView('explorer'))}
            className="rounded-md bg-zinc-100 px-3.5 py-2 text-[12.5px] font-medium text-zinc-950 transition hover:bg-white"
          >
            Open graph explorer
          </button>
        </div>
      </div>

      {/* Borderless KPI Strip */}
      <div className="grid grid-cols-2 gap-6 border-b border-white/[0.08] pb-7 sm:grid-cols-5">
        {statCards.map((card) => (
          <div key={card.label}>
            <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
              {card.label}
            </div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-zinc-100">
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Highest-Impact Components Editorial Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-medium text-zinc-100">
            Highest-impact components
          </h2>
          <span className="font-mono text-[11px] text-zinc-500">
            Deterministic 4-hop rank
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-white/[0.08] font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
              <tr>
                <th className="py-2.5 pr-4 font-normal">Component</th>
                <th className="py-2.5 pr-4 font-normal">Type</th>
                <th className="py-2.5 pr-4 font-normal">Blast radius</th>
                <th className="py-2.5 pr-4 font-normal">Risk score</th>
                <th className="py-2.5 text-right font-normal">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] border-b border-white/[0.06] text-[13px]">
              {data.highRiskComponents.map((item) => (
                <tr key={item.node.id} className="transition hover:bg-white/[0.02]">
                  <td className="py-3.5 pr-4 font-mono text-[12.5px] font-medium text-zinc-100">
                    {item.node.name}
                  </td>
                  <td className="py-3.5 pr-4 text-[12.5px] text-zinc-400">
                    {item.node.type}
                  </td>
                  <td className="py-3.5 pr-4 font-mono text-[12px] text-zinc-400">
                    {item.affectedCount} affected · {item.reliedOnCount} relied-on
                  </td>
                  <td
                    className={`py-3.5 pr-4 font-mono text-[12.5px] font-medium ${riskTextTone(item.riskLevel)}`}
                  >
                    {item.riskScore} · {item.riskLevel}
                  </td>
                  <td className="py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        dispatch(selectNode(item.node.id));
                        dispatch(setActiveView('explorer'));
                      }}
                      className="text-[12.5px] font-medium text-zinc-200 transition hover:text-white"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom 2-Column Clean Hairline Lists */}
      <div className="grid grid-cols-1 gap-10 pt-1 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="text-[15px] font-medium text-zinc-100">
            Direct investigations
          </h2>
          <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
            <button
              type="button"
              disabled={runningImpact}
              onClick={() => void handleAnalyzeComponent('fld-acct-balance')}
              className="flex w-full items-center justify-between gap-4 py-3.5 text-left transition hover:bg-white/[0.02] disabled:opacity-50"
            >
              <div>
                <div className="text-[13px] font-medium text-zinc-100">
                  Trace ACCOUNT.BALANCE impact
                </div>
                <div className="mt-0.5 text-[12px] text-zinc-500">
                  Highlight 4-hop blast radius in Explorer
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
            </button>

            <button
              type="button"
              disabled={runningNLQ}
              onClick={() => void handleQuickNLQ('Which programs depend on ACCOUNT.BALANCE?')}
              className="flex w-full items-center justify-between gap-4 py-3.5 text-left transition hover:bg-white/[0.02] disabled:opacity-50"
            >
              <div>
                <div className="text-[13px] font-medium text-zinc-100">
                  Programs reading ACCOUNT.BALANCE
                </div>
                <div className="mt-0.5 text-[12px] text-zinc-500">
                  Run read-only NL-to-Cypher query
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
            </button>

            <button
              type="button"
              disabled={runningNLQ}
              onClick={() => void handleQuickNLQ('Which applications use CUSTOMER.DATA?')}
              className="flex w-full items-center justify-between gap-4 py-3.5 text-left transition hover:bg-white/[0.02] disabled:opacity-50"
            >
              <div>
                <div className="text-[13px] font-medium text-zinc-100">
                  Applications using CUSTOMER.DATA
                </div>
                <div className="mt-0.5 text-[12px] text-zinc-500">
                  Inspect cross-application dependencies
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-medium text-zinc-100">
              Recent session activity
            </h2>
            <span className="font-mono text-[11px] text-zinc-500">Live audit</span>
          </div>

          {data.recentActivity.length === 0 ? (
            <p className="border-t border-white/[0.06] pt-4 text-xs text-zinc-500">
              No session activity recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
              {data.recentActivity.slice(0, 6).map((act) => (
                <div
                  key={act.id}
                  className="flex items-start justify-between gap-4 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-zinc-100">
                      {act.title}
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-zinc-500">
                      {act.detail}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-zinc-500">
                    {new Date(act.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                      hour12: false,
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
