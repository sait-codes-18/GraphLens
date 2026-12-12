export type PrimaryComponentType =
  | 'Application'
  | 'Program'
  | 'Table'
  | 'Field'
  | 'BusinessRule';

export type ComponentType = PrimaryComponentType | (string & {});

export type RiskLevel = 'High' | 'Medium' | 'Low';

export type DataSourceType = 'demo' | 'json' | 'neo4j';

export interface GraphNode {
  id: string;
  name: string;
  type: ComponentType;
  description: string;
  domain?: string;
  group?: string;
  criticality?: 'high' | 'medium' | 'low';
  owner?: string;
  labels?: string[];
  properties?: Record<string, unknown>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: string;
  label?: string;
  properties?: Record<string, unknown>;
}

export interface GraphDataset {
  name: string;
  description?: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface GraphSchemaLabelInfo {
  label: string;
  count: number;
  properties: string[];
}

export interface GraphSchemaRelInfo {
  type: string;
  count: number;
  fromLabels: string[];
  toLabels: string[];
}

export interface GraphSchemaSummary {
  sourceType: DataSourceType;
  sourceName: string;
  nodeLabels: GraphSchemaLabelInfo[];
  relationshipTypes: GraphSchemaRelInfo[];
  sampleNodeNames: string[];
}

export interface ActivityItem {
  id: string;
  kind: 'query' | 'impact' | 'import' | 'connection' | 'inspect';
  title: string;
  detail: string;
  timestamp: string;
  status: 'success' | 'warning' | 'error';
}

export interface HighRiskSummaryItem {
  node: GraphNode;
  riskScore: number;
  riskLevel: RiskLevel;
  affectedCount: number;
  reliedOnCount: number;
}

export interface DashboardSummary {
  sourceType: DataSourceType;
  sourceName: string;
  totalNodes: number;
  totalRelationships: number;
  counts: {
    applications: number;
    programs: number;
    tables: number;
    fields: number;
    businessRules: number;
    other: number;
  };
  countsByType: Record<string, number>;
  highRiskComponents: HighRiskSummaryItem[];
  recentActivity: ActivityItem[];
  capabilities: {
    anthropicConfigured: boolean;
    anthropicModel: string;
    neo4jConnected: boolean;
  };
}

export interface NodeInspectorDetails {
  node: GraphNode;
  incomingRelationships: Array<{
    edge: GraphEdge;
    sourceNode: GraphNode;
  }>;
  outgoingRelationships: Array<{
    edge: GraphEdge;
    targetNode: GraphNode;
  }>;
  connectedComponents: GraphNode[];
  quickImpact: {
    affectedCount: number;
    reliedOnCount: number;
    riskScore: number;
    riskLevel: RiskLevel;
  };
}

export interface ImpactComponentItem {
  node: GraphNode;
  hopDistance: number;
  direction: 'affected' | 'reliedOn';
  relationshipTypes: string[];
  pathIds: string[];
  pathNames: string[];
  edgeIds: string[];
}

export interface DependencyPath {
  direction: 'affected' | 'reliedOn';
  hopDistance: number;
  nodeIds: string[];
  nodeNames: string[];
  nodeTypes: string[];
  edgeIds: string[];
  edgeTypes: string[];
}

export interface ImpactRiskBreakdown {
  baseHopScore: number;
  typeImpactBonus: number;
  criticalityBonus: number;
  affectedApplications: number;
  affectedBusinessRules: number;
  affectedPrograms: number;
  affectedTablesAndFields: number;
  formulaSummary: string;
}

export interface ImpactExplanation {
  summary: string;
  keyRisks: string[];
  recommendations: string[];
  aiProvider: 'anthropic' | 'deterministic';
  generatedAt: string;
  notice?: string;
}

export interface ImpactAnalysisResult {
  target: GraphNode;
  maxDepth: number;
  totalImpacted: number;
  totalReliedOn: number;
  riskScore: number;
  riskLevel: RiskLevel;
  riskBreakdown: ImpactRiskBreakdown;
  affectedComponents: ImpactComponentItem[];
  reliedOnComponents: ImpactComponentItem[];
  dependencyPaths: DependencyPath[];
  subgraph: {
    nodes: GraphNode[];
    edges: GraphEdge[];
  };
  explanation?: ImpactExplanation;
}

export interface NaturalLanguageQueryResult {
  id: string;
  question: string;
  cypher: string;
  aiProvider: 'anthropic' | 'deterministic';
  aiNotice?: string;
  validation: {
    valid: boolean;
    readOnly: boolean;
    enforcedLimit: number;
  };
  nodes: GraphNode[];
  edges: GraphEdge[];
  rows: Array<Record<string, unknown>>;
  explanation: string;
  executionTimeMs: number;
  createdAt: string;
}

export interface QueryHistoryEntry {
  id: string;
  question: string;
  cypher: string;
  aiProvider: 'anthropic' | 'deterministic';
  nodeCount: number;
  edgeCount: number;
  executionTimeMs: number;
  explanation: string;
  sourceType: DataSourceType;
  sourceName: string;
  createdAt: string;
  status: 'success' | 'error';
  errorMessage?: string;
}

export interface DataSourceStatus {
  activeSource: DataSourceType;
  sourceName: string;
  nodeCount: number;
  edgeCount: number;
  neo4j: {
    configured: boolean;
    connected: boolean;
    uri?: string;
    database?: string;
    username?: string;
    lastTestedAt?: string;
    serverVersion?: string;
    error?: string;
  };
  ai: {
    anthropicConfigured: boolean;
    model: string;
  };
  settings: {
    defaultImpactDepth: number;
    maxQueryResults: number;
    queryTimeoutMs: number;
  };
}
