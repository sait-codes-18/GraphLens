import { useEffect, useState } from 'react';
import {
  useGetSourcesStatusQuery,
  useRunReadOnlyCypherMutation,
  useUpdateSettingsMutation,
} from '../../store/api.ts';
import { useAppDispatch } from '../../store/hooks.ts';
import { setImpactDepth } from '../../store/uiSlice.ts';

export function SettingsView() {
  const dispatch = useAppDispatch();
  const { data: status } = useGetSourcesStatusQuery();
  const [updateSettings, { isLoading: saving }] = useUpdateSettingsMutation();
  const [runCypher, { isLoading: runningCypher }] = useRunReadOnlyCypherMutation();

  const [defaultImpactDepth, setDefaultImpactDepth] = useState(4);
  const [maxQueryResults, setMaxQueryResults] = useState(250);
  const [queryTimeoutMs, setQueryTimeoutMs] = useState(8000);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [cypherInput, setCypherInput] = useState(
    "MATCH (p:Program)-[r:READS|WRITES]->(f:Field) WHERE f.name = 'ACCOUNT.BALANCE' RETURN p, r, f LIMIT 50"
  );
  const [cypherResult, setCypherResult] = useState<string | null>(null);
  const [cypherError, setCypherError] = useState<string | null>(null);

  useEffect(() => {
    if (status?.settings) {
      setDefaultImpactDepth(status.settings.defaultImpactDepth);
      setMaxQueryResults(status.settings.maxQueryResults);
      setQueryTimeoutMs(status.settings.queryTimeoutMs);
    }
  }, [status?.settings]);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavedMsg(null);
    const res = await updateSettings({
      defaultImpactDepth,
      maxQueryResults,
      queryTimeoutMs,
    }).unwrap();
    dispatch(setImpactDepth(res.settings.defaultImpactDepth));
    setSavedMsg('Session execution limits updated.');
  }

  async function handleRunCypher(e: React.FormEvent) {
    e.preventDefault();
    setCypherResult(null);
    setCypherError(null);
    try {
      const res = await runCypher({ cypher: cypherInput }).unwrap();
      setCypherResult(
        JSON.stringify(
          {
            readOnlyVerified: res.validation.readOnly,
            enforcedLimit: res.validation.enforcedLimit,
            executionTimeMs: res.executionTimeMs,
            nodesReturned: res.nodes.length,
            edgesReturned: res.edges.length,
            sampleRows: res.rows.slice(0, 8),
          },
          null,
          2
        )
      );
    } catch (err) {
      setCypherError(
        (err as { data?: { error?: string } })?.data?.error ??
          'Cypher execution rejected.'
      );
    }
  }

  return (
    <div className="flex-1 overflow-y-auto bg-[#0E0E11] px-8 py-7 space-y-8">
      <div className="border-b border-white/[0.08] pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
          Settings
        </h1>
        <p className="mt-1 text-[13px] text-zinc-400">
          Configure traversal limits and verify read-only Cypher guardrails.
        </p>
      </div>

      {/* 2-Column Limits & Security Posture */}
      <div className="grid grid-cols-1 gap-10 border-b border-white/[0.08] pb-8 lg:grid-cols-2">
        <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
          <h2 className="text-[15px] font-medium text-zinc-100">
            Traversal & query limits
          </h2>

          <div>
            <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
              Default impact depth (1–6 hops)
            </label>
            <input
              type="number"
              min={1}
              max={6}
              value={defaultImpactDepth}
              onChange={(e) => setDefaultImpactDepth(Number(e.target.value))}
              className="w-full rounded-md border border-white/[0.1] bg-[#141418] px-3 py-2 font-mono text-[12.5px] text-zinc-100 focus:border-white/25 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
              Maximum query results (20–500)
            </label>
            <input
              type="number"
              min={20}
              max={500}
              value={maxQueryResults}
              onChange={(e) => setMaxQueryResults(Number(e.target.value))}
              className="w-full rounded-md border border-white/[0.1] bg-[#141418] px-3 py-2 font-mono text-[12.5px] text-zinc-100 focus:border-white/25 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
              Neo4j read timeout (ms)
            </label>
            <input
              type="number"
              min={1000}
              max={30000}
              step={500}
              value={queryTimeoutMs}
              onChange={(e) => setQueryTimeoutMs(Number(e.target.value))}
              className="w-full rounded-md border border-white/[0.1] bg-[#141418] px-3 py-2 font-mono text-[12.5px] text-zinc-100 focus:border-white/25 focus:outline-none"
            />
          </div>

          {savedMsg && (
            <div className="text-[12px] text-emerald-400">{savedMsg}</div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-zinc-100 px-4 py-2 text-[12.5px] font-medium text-zinc-950 transition hover:bg-white disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save settings'}
          </button>
        </form>

        <div className="space-y-4 lg:border-l lg:border-white/[0.08] lg:pl-10">
          <h2 className="text-[15px] font-medium text-zinc-100">Security posture</h2>
          <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06] text-[12.5px]">
            <div className="py-3.5">
              <div className="font-medium text-zinc-200">Server-side keys only</div>
              <p className="mt-1 text-[12px] text-zinc-500">
                Anthropic API keys and Neo4j credentials remain strictly server-side and never reach the client bundle.
              </p>
            </div>
            <div className="py-3.5">
              <div className="font-medium text-zinc-200">Read-only Cypher guard</div>
              <p className="mt-1 text-[12px] text-zinc-500">
                CREATE, DELETE, DETACH, SET, MERGE, REMOVE, DROP, LOAD CSV, and CALL procedures are rejected before execution.
              </p>
            </div>
            <div className="py-3.5">
              <div className="font-medium text-zinc-200">Claude AI mode</div>
              <p className="mt-1 text-[12px] text-zinc-500">
                {status?.ai.anthropicConfigured
                  ? `Active (${status.ai.model}) — schema metadata only.`
                  : 'Using deterministic schema-aware fallback (ANTHROPIC_API_KEY unset).'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Read-Only Cypher Sandbox */}
      <form onSubmit={handleRunCypher} className="space-y-3.5 text-xs">
        <h2 className="text-[15px] font-medium text-zinc-100">
          Read-only Cypher sandbox
        </h2>

        <textarea
          rows={3}
          value={cypherInput}
          onChange={(e) => setCypherInput(e.target.value)}
          className="w-full rounded-md border border-white/[0.1] bg-[#121216] p-3 font-mono text-[12px] text-zinc-200 focus:border-white/25 focus:outline-none"
        />

        <div className="flex items-center gap-2.5">
          <button
            type="submit"
            disabled={runningCypher}
            className="rounded-md bg-zinc-100 px-4 py-2 text-[12.5px] font-medium text-zinc-950 transition hover:bg-white disabled:opacity-50"
          >
            {runningCypher ? 'Executing...' : 'Validate & execute'}
          </button>
          <button
            type="button"
            onClick={() => setCypherInput('MATCH (n) DELETE n RETURN n')}
            className="rounded-md border border-white/[0.12] bg-transparent px-3.5 py-2 text-[12.5px] font-medium text-zinc-300 transition hover:border-[#E06C75]/50 hover:text-[#F29A9F]"
          >
            Test write block
          </button>
        </div>

        {cypherError && (
          <div className="rounded border border-[#E06C75]/35 bg-[#E06C75]/10 p-3 font-mono text-[12px] text-[#F29A9F]">
            {cypherError}
          </div>
        )}

        {cypherResult && (
          <pre className="max-h-56 overflow-auto rounded border border-white/[0.08] bg-[#121216] p-3.5 font-mono text-[11.5px] text-zinc-300">
            {cypherResult}
          </pre>
        )}
      </form>
    </div>
  );
}
