import { useClearQueryHistoryMutation, useGetQueryHistoryQuery, useRunNaturalLanguageQueryMutation } from '../../store/api.ts';
import { useAppDispatch } from '../../store/hooks.ts';
import { applyNLQueryResult } from '../../store/uiSlice.ts';

export function QueryHistoryView() {
  const dispatch = useAppDispatch();
  const { data, isLoading } = useGetQueryHistoryQuery();
  const [clearHistory, { isLoading: clearing }] = useClearQueryHistoryMutation();
  const [runNLQuery, { isLoading: running }] = useRunNaturalLanguageQueryMutation();

  const entries = data?.entries ?? [];

  async function handleRerun(question: string) {
    const res = await runNLQuery({ question }).unwrap();
    dispatch(applyNLQueryResult(res));
  }

  return (
    <div className="flex-1 overflow-y-auto bg-[#0E0E11] px-8 py-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
            Query history
          </h1>
          <p className="mt-1 text-[13px] text-zinc-400">
            Session log of plain-English questions, validated read-only Cypher queries, and execution metrics.
          </p>
        </div>

        {entries.length > 0 && (
          <button
            type="button"
            disabled={clearing}
            onClick={() => void clearHistory()}
            className="rounded-md border border-white/[0.12] bg-transparent px-3.5 py-2 text-[12.5px] font-medium text-zinc-300 transition hover:border-[#E06C75]/50 hover:text-[#F29A9F] disabled:opacity-50"
          >
            Clear history
          </button>
        )}
      </div>

      {isLoading ? (
        <p className="text-xs text-zinc-500">Loading history...</p>
      ) : entries.length === 0 ? (
        <div className="border-b border-white/[0.06] py-14 text-center">
          <p className="text-[14px] font-medium text-zinc-200">No queries executed yet</p>
          <p className="mt-1 text-[12.5px] text-zinc-500">
            Use the query bar above to ask a natural-language question about your graph.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06] border-b border-white/[0.06]">
          {entries.map((entry) => (
            <div key={entry.id} className="space-y-2.5 py-5 text-[12.5px]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`font-mono text-[10.5px] uppercase tracking-wider ${
                        entry.status === 'success' ? 'text-emerald-400' : 'text-[#E06C75]'
                      }`}
                    >
                      {entry.status === 'success' ? 'OK' : 'ERR'}
                    </span>
                    <span className="text-[14px] font-medium text-zinc-100">
                      {entry.question}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-zinc-500">
                    <span>
                      {new Date(entry.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                        hour12: false,
                      })}
                    </span>
                    <span>·</span>
                    <span>
                      {entry.nodeCount} nodes / {entry.edgeCount} edges
                    </span>
                    <span>·</span>
                    <span>{entry.executionTimeMs} ms</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={running}
                  onClick={() => void handleRerun(entry.question)}
                  className="shrink-0 rounded-md border border-white/[0.12] px-3 py-1.5 text-[12px] font-medium text-zinc-200 transition hover:bg-white/[0.05] disabled:opacity-50"
                >
                  Run in explorer
                </button>
              </div>

              <div className="rounded border border-white/[0.07] bg-[#121216] px-3 py-2 font-mono text-[11.5px] text-zinc-300">
                {entry.cypher}
              </div>

              <p className="text-[12.5px] leading-relaxed text-zinc-400">
                {entry.explanation}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
