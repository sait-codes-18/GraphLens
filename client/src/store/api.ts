import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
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

export const graphLensApi = createApi({
  reducerPath: 'graphLensApi',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api',
    credentials: 'include',
  }),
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
