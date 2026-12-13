import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  UploadCloud,
} from 'lucide-react';
import {
  clearCachedJsonUpload,
  saveCachedJsonUpload,
  useConnectNeo4jMutation,
  useGetGraphQuery,
  useGetSourcesStatusQuery,
  useSwitchToDemoMutation,
  useTestNeo4jConnectionMutation,
  useUploadJsonDatasetMutation,
} from '../../store/api.ts';
import { useAppDispatch } from '../../store/hooks.ts';
import { resetExplorerToOverview, setActiveView } from '../../store/uiSlice.ts';

const SAMPLE_CUSTOM_JSON = {
  name: 'Treasury Wire Settlement Subsystem',
  description: 'Sample custom legacy schema demonstrating dynamic GraphLens normalization.',
  nodes: [
    { id: 'app-treasury', name: 'Treasury Portal', type: 'Application', domain: 'Treasury', criticality: 'high' },
    { id: 'prog-fx', name: 'FXRATE_CALC', type: 'Program', domain: 'Treasury', criticality: 'high' },
    { id: 'prog-swiftsend', name: 'SWIFT_MT103', type: 'Program', domain: 'Treasury', criticality: 'high' },
    { id: 'tbl-fx', name: 'FX_RATES', type: 'Table', domain: 'Treasury', criticality: 'medium' },
    { id: 'fld-fx-spot', name: 'FX.SPOT_RATE', type: 'Field', domain: 'Treasury', criticality: 'high' },
    { id: 'rule-fx01', name: 'BR-TREASURY-01: Cutoff Window', type: 'BusinessRule', domain: 'Treasury', criticality: 'medium' },
  ],
  edges: [
    { source: 'app-treasury', target: 'prog-fx', type: 'CONTAINS' },
    { source: 'app-treasury', target: 'prog-swiftsend', type: 'CONTAINS' },
    { source: 'prog-swiftsend', target: 'prog-fx', type: 'CALLS' },
    { source: 'prog-fx', target: 'tbl-fx', type: 'READS' },
    { source: 'tbl-fx', target: 'fld-fx-spot', type: 'CONTAINS' },
    { source: 'prog-fx', target: 'fld-fx-spot', type: 'READS' },
    { source: 'prog-swiftsend', target: 'rule-fx01', type: 'ENFORCES' },
    { source: 'rule-fx01', target: 'fld-fx-spot', type: 'DEPENDS_ON' },
  ],
};

export function DataSourcesView() {
  const dispatch = useAppDispatch();
  const { data: status } = useGetSourcesStatusQuery();
  const { data: graphData } = useGetGraphQuery();

  const [switchToDemo, { isLoading: switchingDemo }] = useSwitchToDemoMutation();
  const [uploadJson, { isLoading: uploading }] = useUploadJsonDatasetMutation();
  const [testNeo4j, { isLoading: testing }] = useTestNeo4jConnectionMutation();
  const [connectNeo4j, { isLoading: connecting }] = useConnectNeo4jMutation();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [uri, setUri] = useState(status?.neo4j.uri ?? 'bolt://localhost:7687');
  const [database, setDatabase] = useState(status?.neo4j.database ?? 'neo4j');
  const [username, setUsername] = useState(status?.neo4j.username ?? 'neo4j');
  const [password, setPassword] = useState('');
  const [neo4jMsg, setNeo4jMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  async function handleFileUpload(file: File) {
    setUploadMsg(null);
    if (!file.name.toLowerCase().endsWith('.json')) {
      setUploadMsg({ type: 'error', text: 'Please upload a valid .json file.' });
      return;
    }

    const rawText = await file.text();
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await uploadJson(formData).unwrap();
      saveCachedJsonUpload(file.name, rawText);
      dispatch(resetExplorerToOverview(undefined));
      setUploadMsg({
        type: 'success',
        text: `Loaded "${res.sourceName}" with ${res.nodeCount} components and ${res.edgeCount} relationships.`,
      });
    } catch (err) {
      const msg =
        (err as { data?: { error?: string } })?.data?.error ??
        'JSON import validation failed.';
      setUploadMsg({ type: 'error', text: msg });
    }
  }

  async function handleTestConnection() {
    setNeo4jMsg(null);
    try {
      const res = await testNeo4j({ uri, database, username, password }).unwrap();
      setNeo4jMsg({
        type: res.connected ? 'success' : 'error',
        text: res.connected
          ? `Connected cleanly (${res.serverVersion ?? 'Neo4j'}). Ready to load schema.`
          : res.error ?? 'Connection test failed.',
      });
    } catch (err) {
      const msg =
        (err as { data?: { error?: string } })?.data?.error ??
        'Failed to reach Neo4j Bolt endpoint.';
      setNeo4jMsg({ type: 'error', text: msg });
    }
  }

  async function handleConnectNeo4j(e: React.FormEvent) {
    e.preventDefault();
    setNeo4jMsg(null);
    try {
      const res = await connectNeo4j({ uri, database, username, password }).unwrap();
      clearCachedJsonUpload();
      dispatch(resetExplorerToOverview(undefined));
      setNeo4jMsg({
        type: 'success',
        text: `Connected to Neo4j (${res.serverVersion}) — discovered ${res.schema.nodeLabels.length} labels and loaded ${res.nodeCount} components.`,
      });
    } catch (err) {
      const msg =
        (err as { data?: { error?: string } })?.data?.error ??
        'Failed to connect and read Neo4j schema.';
      setNeo4jMsg({ type: 'error', text: msg });
    }
  }

  async function handleSwitchDemo() {
    setUploadMsg(null);
    setNeo4jMsg(null);
    await switchToDemo().unwrap();
    clearCachedJsonUpload();
    dispatch(resetExplorerToOverview(undefined));
  }

  function handleDownloadSampleJson() {
    const blob = new Blob([JSON.stringify(SAMPLE_CUSTOM_JSON, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'graphlens-sample-schema.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex-1 overflow-y-auto bg-[#0E0E11] px-8 py-7 space-y-8">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div>
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
              Data sources
            </h1>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
              {status?.activeSource?.toUpperCase() ?? 'DEMO'}
            </span>
          </div>
          <p className="mt-1 text-[13px] text-zinc-400">
            Active: <span className="text-zinc-200">{status?.sourceName ?? 'Loading...'}</span> ·{' '}
            {status?.nodeCount ?? 0} nodes · {status?.edgeCount ?? 0} relationships
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => dispatch(setActiveView('explorer'))}
            className="rounded-md border border-white/[0.12] bg-transparent px-3.5 py-2 text-[12.5px] font-medium text-zinc-200 transition hover:bg-white/[0.05]"
          >
            Open explorer
          </button>
          <button
            type="button"
            disabled={switchingDemo}
            onClick={handleSwitchDemo}
            className="rounded-md bg-zinc-100 px-3.5 py-2 text-[12.5px] font-medium text-zinc-950 transition hover:bg-white disabled:opacity-50"
          >
            Load demo mock graph
          </button>
        </div>
      </div>

      {/* 2-Column Open Connection & Upload Section */}
      <div className="grid grid-cols-1 gap-10 border-b border-white/[0.08] pb-8 lg:grid-cols-2">
        {/* Live Neo4j Integration */}
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-medium text-zinc-100">
                Live Neo4j database (Bolt)
              </h2>
              <p className="mt-0.5 text-[12px] text-zinc-500">
                Credentials stay strictly inside your server-side signed session.
              </p>
            </div>
            {status?.neo4j.connected && (
              <span className="font-mono text-[11px] text-emerald-400">Connected</span>
            )}
          </div>

          <form onSubmit={handleConnectNeo4j} className="space-y-3.5 text-xs">
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
                Neo4j Bolt URI
              </label>
              <input
                type="text"
                required
                value={uri}
                onChange={(e) => setUri(e.target.value)}
                placeholder="bolt://localhost:7687"
                className="w-full rounded-md border border-white/[0.1] bg-[#141418] px-3 py-2 font-mono text-[12.5px] text-zinc-100 focus:border-white/25 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
                  Database name
                </label>
                <input
                  type="text"
                  required
                  value={database}
                  onChange={(e) => setDatabase(e.target.value)}
                  className="w-full rounded-md border border-white/[0.1] bg-[#141418] px-3 py-2 font-mono text-[12.5px] text-zinc-100 focus:border-white/25 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
                  Read-only username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-md border border-white/[0.1] bg-[#141418] px-3 py-2 font-mono text-[12.5px] text-zinc-100 focus:border-white/25 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-md border border-white/[0.1] bg-[#141418] px-3 py-2 font-mono text-[12.5px] text-zinc-100 focus:border-white/25 focus:outline-none"
              />
            </div>

            {neo4jMsg && (
              <div
                className={`flex items-start gap-2 rounded border p-3 text-xs ${
                  neo4jMsg.type === 'success'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-[#E06C75]/35 bg-[#E06C75]/10 text-[#F29A9F]'
                }`}
              >
                {neo4jMsg.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{neo4jMsg.text}</span>
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                disabled={testing || !uri || !username || !password}
                onClick={handleTestConnection}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.12] bg-transparent px-3.5 py-2 text-[12.5px] font-medium text-zinc-200 transition hover:bg-white/[0.05] disabled:opacity-45"
              >
                {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Test connection
              </button>
              <button
                type="submit"
                disabled={connecting || !uri || !username || !password}
                className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-4 py-2 text-[12.5px] font-medium text-zinc-950 transition hover:bg-white disabled:opacity-45"
              >
                {connecting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Connect & read schema
              </button>
            </div>
          </form>
        </div>

        {/* JSON Upload Dropzone */}
        <div className="space-y-5 lg:border-l lg:border-white/[0.08] lg:pl-10">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-medium text-zinc-100">JSON graph upload</h2>
              <p className="mt-0.5 text-[12px] text-zinc-500">
                Validates and normalizes flexible node and edge schemas.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadSampleJson}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.12] px-2.5 py-1.5 text-[11.5px] font-medium text-zinc-300 transition hover:bg-white/[0.05] hover:text-zinc-100"
            >
              <Download className="h-3 w-3" />
              Sample JSON
            </button>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFileUpload(file);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed p-10 text-center transition ${
              dragActive
                ? 'border-zinc-200 bg-white/[0.04]'
                : 'border-white/[0.14] bg-[#121216] hover:border-white/30'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileUpload(file);
                e.target.value = '';
              }}
            />
            {uploading ? (
              <Loader2 className="h-6 w-6 animate-spin text-zinc-300" />
            ) : (
              <UploadCloud className="h-6 w-6 text-zinc-400" />
            )}
            <p className="mt-3 text-[13px] font-medium text-zinc-200">
              Drag & drop a JSON file here, or click to select
            </p>
            <p className="mt-1 text-[11.5px] text-zinc-500">
              Supports nodes/edges, components/relationships, and Cytoscape JSON exports
            </p>
          </div>

          {uploadMsg && (
            <div
              className={`flex items-start gap-2 rounded border p-3 text-xs ${
                uploadMsg.type === 'success'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-[#E06C75]/35 bg-[#E06C75]/10 text-[#F29A9F]'
              }`}
            >
              {uploadMsg.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{uploadMsg.text}</span>
            </div>
          )}
        </div>
      </div>

      {/* Discovered Schema Hairline Tables */}
      {graphData?.schema && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-medium text-zinc-100">
              Discovered graph schema
            </h2>
            <span className="font-mono text-[11px] text-zinc-500">
              Dynamic runtime inspection
            </span>
          </div>

          <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
            <div>
              <div className="border-b border-white/[0.08] pb-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
                Node labels ({graphData.schema.nodeLabels.length})
              </div>
              <div className="divide-y divide-white/[0.06] border-b border-white/[0.06]">
                {graphData.schema.nodeLabels.map((lbl) => (
                  <div
                    key={lbl.label}
                    className="flex items-center justify-between py-3 text-[12.5px]"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-medium text-zinc-100">
                        :{lbl.label}
                      </span>
                      <span className="ml-2.5 text-[11.5px] text-zinc-500">
                        {lbl.properties.slice(0, 4).join(', ')}
                      </span>
                    </div>
                    <span className="font-mono text-zinc-400">{lbl.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="border-b border-white/[0.08] pb-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-zinc-500">
                Relationship types ({graphData.schema.relationshipTypes.length})
              </div>
              <div className="divide-y divide-white/[0.06] border-b border-white/[0.06]">
                {graphData.schema.relationshipTypes.map((rel) => (
                  <div
                    key={rel.type}
                    className="flex items-center justify-between gap-4 py-3 text-[12.5px]"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-medium text-zinc-100">
                        :{rel.type}
                      </span>
                      <div className="mt-0.5 truncate font-mono text-[11px] text-zinc-500">
                        ({rel.fromLabels.join('|') || '*'}) → ({rel.toLabels.join('|') || '*'})
                      </div>
                    </div>
                    <span className="font-mono text-zinc-400">{rel.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
