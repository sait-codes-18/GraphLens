import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import type {
  DashboardSummary,
  DataSourceStatus,
  GraphEdge,
  GraphNode,
  GraphSchemaSummary,
  ImpactAnalysisResult,
  NaturalLanguageQueryResult,
  NodeInspectorDetails,
  QueryHistoryEntry,
} from '../../../shared/types.ts';

export interface GraphPayload {
  sourceType: 'demo' | 'json' | 'neo4j';
  sourceName: string;
  description?: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  totalNodes: number;
  totalEdges: number;
  schema: GraphSchemaSummary;
}

export interface Neo4jCredentialsPayload {
  uri: string;
  database: string;
  username: string;
  password: string;
}

const ACTIVE_JSON_STORAGE_KEY = 'graphlens_active_json_upload';

export function saveCachedJsonUpload(fileName: string, rawText: string): void {
  try {
    if (rawText.length <= 2 * 1024 * 1024) {
      sessionStorage.setItem(
        ACTIVE_JSON_STORAGE_KEY,
        JSON.stringify({ fileName, rawText })
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function clearCachedJsonUpload(): void {
  try {
    sessionStorage.removeItem(ACTIVE_JSON_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

function readCachedJsonUpload(): { fileName: string; rawText: string } | null {
  try {
    const raw = sessionStorage.getItem(ACTIVE_JSON_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { fileName?: string; rawText?: string };
    if (typeof parsed.fileName === 'string' && typeof parsed.rawText === 'string') {
      return { fileName: parsed.fileName, rawText: parsed.rawText };
    }
    return null;
  } catch {
    return null;
  }
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: '/api',
  credentials: 'include',
});

let pendingRehydrate: Promise<boolean> | null = null;

const baseQueryWithSessionSync: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);

  const url = typeof args === 'string' ? args : args.url;
  const isSourceMutation =
    url.startsWith('/sources/demo') ||
    url.startsWith('/sources/upload') ||
    url.startsWith('/sources/neo4j/connect');

  if (!isSourceMutation) {
    const serverSource = result.meta?.response?.headers.get('X-GraphLens-Active-Source');
    const cached = readCachedJsonUpload();
    if (serverSource === 'demo' && cached) {
      if (!pendingRehydrate) {
        pendingRehydrate = (async () => {
          try {
            const fd = new FormData();
            fd.append(
              'file',
              new Blob([cached.rawText], { type: 'application/json' }),
              cached.fileName
            );
            const syncRes = await rawBaseQuery(
              { url: '/sources/upload', method: 'POST', body: fd },
              api,
              extraOptions
            );
            return !syncRes.error;
          } finally {
            pendingRehydrate = null;
          }
        })();
      }
      const rehydrated = await pendingRehydrate;
      if (rehydrated) {
        result = await rawBaseQuery(args, api, extraOptions);
      }
    }
  }

  return result;
};

export const graphLensApi = createApi({
  reducerPath: 'graphLensApi',
  baseQuery: baseQueryWithSessionSync,
  tagTypes: ['Dashboard', 'Graph', 'Sources', 'History', 'Node'],
  endpoints: (builder) => ({
    getDashboard: builder.query<DashboardSummary, void>({
      query: () => '/dashboard',
      providesTags: ['Dashboard'],
    }),

    getGraph: builder.query<GraphPayload, { search?: string; type?: string } | void>({
      query: (params) => {
        const searchParams = new URLSearchParams();
        if (params?.search) searchParams.set('search', params.search);
        if (params?.type && params.type !== 'All') searchParams.set('type', params.type);
        const qs = searchParams.toString();
        return `/graph${qs ? `?${qs}` : ''}`;
      },
      providesTags: ['Graph'],
    }),

    getNodeInspector: builder.query<NodeInspectorDetails, string>({
      query: (id) => `/graph/node/${encodeURIComponent(id)}`,
      providesTags: (_result, _error, id) => [{ type: 'Node', id }],
    }),

    getNodeNeighbors: builder.query<{ nodes: GraphNode[]; edges: GraphEdge[] }, string>({
      query: (id) => `/graph/node/${encodeURIComponent(id)}/neighbors`,
    }),

    analyzeImpact: builder.mutation<
      ImpactAnalysisResult,
      { nodeId: string; maxDepth?: number; includeExplanation?: boolean }
    >({
      query: (body) => ({
        url: '/impact',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Dashboard'],
    }),

    runNaturalLanguageQuery: builder.mutation<
      NaturalLanguageQueryResult,
      { question: string; contextNodeId?: string }
    >({
      query: (body) => ({
        url: '/query/nl',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['History', 'Dashboard'],
    }),

    runReadOnlyCypher: builder.mutation<
      {
        cypher: string;
        validation: { valid: boolean; readOnly: boolean; enforcedLimit: number };
        nodes: GraphNode[];
        edges: GraphEdge[];
        rows: Array<Record<string, unknown>>;
        executionTimeMs: number;
      },
      { cypher: string }
    >({
      query: (body) => ({
        url: '/query/cypher',
        method: 'POST',
        body,
      }),
    }),

    getQueryHistory: builder.query<{ entries: QueryHistoryEntry[] }, void>({
      query: () => '/query/history',
      providesTags: ['History'],
    }),

    clearQueryHistory: builder.mutation<{ ok: boolean }, void>({
      query: () => ({
        url: '/query/history',
        method: 'DELETE',
      }),
      invalidatesTags: ['History'],
    }),

    getSourcesStatus: builder.query<DataSourceStatus, void>({
      query: () => '/sources/status',
      providesTags: ['Sources'],
    }),

    switchToDemo: builder.mutation<
      { ok: boolean; activeSource: string; sourceName: string; nodeCount: number; edgeCount: number },
      void
    >({
      query: () => ({
        url: '/sources/demo',
        method: 'POST',
      }),
      invalidatesTags: ['Dashboard', 'Graph', 'Sources', 'Node'],
    }),

    uploadJsonDataset: builder.mutation<
      {
        ok: boolean;
        activeSource: string;
        sourceName: string;
        nodeCount: number;
        edgeCount: number;
        schema: GraphSchemaSummary;
      },
      FormData
    >({
      query: (formData) => ({
        url: '/sources/upload',
        method: 'POST',
        body: formData,
      }),
      invalidatesTags: ['Dashboard', 'Graph', 'Sources', 'Node'],
    }),

    testNeo4jConnection: builder.mutation<
      { connected: boolean; serverVersion?: string; testedAt?: string; error?: string },
      Neo4jCredentialsPayload
    >({
      query: (body) => ({
        url: '/sources/neo4j/test',
        method: 'POST',
        body,
      }),
    }),

    connectNeo4j: builder.mutation<
      {
        ok: boolean;
        activeSource: string;
        sourceName: string;
        nodeCount: number;
        edgeCount: number;
        serverVersion: string;
        schema: GraphSchemaSummary;
      },
      Neo4jCredentialsPayload
    >({
      query: (body) => ({
        url: '/sources/neo4j/connect',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Dashboard', 'Graph', 'Sources', 'Node'],
    }),

    updateSettings: builder.mutation<
      { ok: boolean; settings: DataSourceStatus['settings'] },
      Partial<DataSourceStatus['settings']>
    >({
      query: (body) => ({
        url: '/settings',
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Sources'],
    }),
  }),
});

export const {
  useGetDashboardQuery,
  useGetGraphQuery,
  useGetNodeInspectorQuery,
  useLazyGetNodeNeighborsQuery,
  useAnalyzeImpactMutation,
  useRunNaturalLanguageQueryMutation,
  useRunReadOnlyCypherMutation,
  useGetQueryHistoryQuery,
  useClearQueryHistoryMutation,
  useGetSourcesStatusQuery,
  useSwitchToDemoMutation,
  useUploadJsonDatasetMutation,
  useTestNeo4jConnectionMutation,
  useConnectNeo4jMutation,
  useUpdateSettingsMutation,
} = graphLensApi;
