import type {
  ActivityItem,
  DashboardSummary,
  DataSourceType,
  GraphDataset,
  GraphEdge,
  GraphNode,
  GraphSchemaLabelInfo,
  GraphSchemaRelInfo,
  GraphSchemaSummary,
  HighRiskSummaryItem,
  NodeInspectorDetails,
} from '../../../shared/types.js';
import { analyzeImpact } from './impactEngine.js';

export function buildSchemaSummary(
  dataset: GraphDataset,
  sourceType: DataSourceType
): GraphSchemaSummary {
  const labelMap = new Map<string, { count: number; props: Set<string> }>();
  const nodeMap = new Map<string, GraphNode>();

  for (const node of dataset.nodes) {
    nodeMap.set(node.id, node);
    const label = node.type || 'Component';
    let entry = labelMap.get(label);
    if (!entry) {
      entry = { count: 0, props: new Set(['id', 'name', 'type', 'description']) };
      labelMap.set(label, entry);
    }
    entry.count++;
    if (node.domain) entry.props.add('domain');
    if (node.criticality) entry.props.add('criticality');
    if (node.owner) entry.props.add('owner');
    if (node.properties) {
      for (const k of Object.keys(node.properties)) entry.props.add(k);
    }
  }

  const relMap = new Map<
    string,
    { count: number; fromLabels: Set<string>; toLabels: Set<string> }
  >();

  for (const edge of dataset.edges) {
    const type = edge.type || 'RELATED_TO';
    let entry = relMap.get(type);
    if (!entry) {
      entry = { count: 0, fromLabels: new Set(), toLabels: new Set() };
      relMap.set(type, entry);
    }
    entry.count++;
    const src = nodeMap.get(edge.source);
    const tgt = nodeMap.get(edge.target);
    if (src) entry.fromLabels.add(src.type);
    if (tgt) entry.toLabels.add(tgt.type);
  }

  const nodeLabels: GraphSchemaLabelInfo[] = Array.from(labelMap.entries())
    .map(([label, info]) => ({
      label,
      count: info.count,
      properties: Array.from(info.props),
    }))
    .sort((a, b) => b.count - a.count);

  const relationshipTypes: GraphSchemaRelInfo[] = Array.from(relMap.entries())
    .map(([type, info]) => ({
      type,
      count: info.count,
      fromLabels: Array.from(info.fromLabels),
      toLabels: Array.from(info.toLabels),
    }))
    .sort((a, b) => b.count - a.count);

  const sampleNodeNames = dataset.nodes.slice(0, 30).map((n) => n.name);

  return {
    sourceType,
    sourceName: dataset.name,
    nodeLabels,
    relationshipTypes,
    sampleNodeNames,
  };
}

export function buildDashboardSummary(
  dataset: GraphDataset,
  sourceType: DataSourceType,
  recentActivity: ActivityItem[],
  capabilities: {
    anthropicConfigured: boolean;
    anthropicModel: string;
    neo4jConnected: boolean;
  }
): DashboardSummary {
  const countsByType: Record<string, number> = {};
  let applications = 0;
  let programs = 0;
  let tables = 0;
  let fields = 0;
  let businessRules = 0;
  let other = 0;

  for (const node of dataset.nodes) {
    countsByType[node.type] = (countsByType[node.type] ?? 0) + 1;
    if (node.type === 'Application') applications++;
    else if (node.type === 'Program') programs++;
    else if (node.type === 'Table') tables++;
    else if (node.type === 'Field') fields++;
    else if (node.type === 'BusinessRule') businessRules++;
    else other++;
  }

  // Compute deterministic impact ranking across high-degree / high-criticality candidates
  const degreeMap = new Map<string, number>();
  for (const edge of dataset.edges) {
    degreeMap.set(edge.source, (degreeMap.get(edge.source) ?? 0) + 1);
    degreeMap.set(edge.target, (degreeMap.get(edge.target) ?? 0) + 1);
  }

  const candidates = [...dataset.nodes]
    .sort((a, b) => (degreeMap.get(b.id) ?? 0) - (degreeMap.get(a.id) ?? 0))
    .slice(0, 20);

  const ranked: HighRiskSummaryItem[] = candidates
    .map((node) => {
      const impact = analyzeImpact(dataset, node.id, 4);
      return {
        node,
        riskScore: impact.riskScore,
        riskLevel: impact.riskLevel,
        affectedCount: impact.totalImpacted,
        reliedOnCount: impact.totalReliedOn,
      };
    })
    .sort((a, b) => b.riskScore - a.riskScore || b.affectedCount - a.affectedCount)
    .slice(0, 6);

  return {
    sourceType,
    sourceName: dataset.name,
    totalNodes: dataset.nodes.length,
    totalRelationships: dataset.edges.length,
    counts: {
      applications,
      programs,
      tables,
      fields,
      businessRules,
      other,
    },
    countsByType,
    highRiskComponents: ranked,
    recentActivity: recentActivity.slice(0, 12),
    capabilities,
  };
}

export function getNodeInspectorDetails(
  dataset: GraphDataset,
  nodeId: string,
  defaultImpactDepth = 4
): NodeInspectorDetails {
  const nodeMap = new Map<string, GraphNode>(dataset.nodes.map((n) => [n.id, n]));
  const node = nodeMap.get(nodeId);
  if (!node) {
    throw new Error(`Component not found: ${nodeId}`);
  }

  const incomingRelationships: Array<{ edge: GraphEdge; sourceNode: GraphNode }> = [];
  const outgoingRelationships: Array<{ edge: GraphEdge; targetNode: GraphNode }> = [];
  const connectedMap = new Map<string, GraphNode>();

  for (const edge of dataset.edges) {
    if (edge.target === nodeId) {
      const src = nodeMap.get(edge.source);
      if (src) {
        incomingRelationships.push({ edge, sourceNode: src });
        connectedMap.set(src.id, src);
      }
    }
    if (edge.source === nodeId) {
      const tgt = nodeMap.get(edge.target);
      if (tgt) {
        outgoingRelationships.push({ edge, targetNode: tgt });
        connectedMap.set(tgt.id, tgt);
      }
    }
  }

  const quickImpactResult = analyzeImpact(dataset, nodeId, defaultImpactDepth);

  return {
    node,
    incomingRelationships,
    outgoingRelationships,
    connectedComponents: Array.from(connectedMap.values()),
    quickImpact: {
      affectedCount: quickImpactResult.totalImpacted,
      reliedOnCount: quickImpactResult.totalReliedOn,
      riskScore: quickImpactResult.riskScore,
      riskLevel: quickImpactResult.riskLevel,
    },
  };
}

export function getNodeNeighbors(
  dataset: GraphDataset,
  nodeId: string
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const nodeMap = new Map<string, GraphNode>(dataset.nodes.map((n) => [n.id, n]));
  const center = nodeMap.get(nodeId);
  if (!center) {
    throw new Error(`Component not found: ${nodeId}`);
  }

  const relatedEdges: GraphEdge[] = [];
  const neighborNodes = new Map<string, GraphNode>([[center.id, center]]);

  for (const edge of dataset.edges) {
    if (edge.source === nodeId) {
      const tgt = nodeMap.get(edge.target);
      if (tgt) {
        relatedEdges.push(edge);
        neighborNodes.set(tgt.id, tgt);
      }
    } else if (edge.target === nodeId) {
      const src = nodeMap.get(edge.source);
      if (src) {
        relatedEdges.push(edge);
        neighborNodes.set(src.id, src);
      }
    }
  }

  return {
    nodes: Array.from(neighborNodes.values()),
    edges: relatedEdges,
  };
}
