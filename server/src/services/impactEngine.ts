import type {
  DependencyPath,
  GraphDataset,
  GraphEdge,
  GraphNode,
  ImpactAnalysisResult,
  ImpactComponentItem,
  ImpactRiskBreakdown,
  RiskLevel,
} from '../../../shared/types.js';

const DEPENDENCY_EDGE_TYPES = new Set([
  'CALLS',
  'READS',
  'USES',
  'DEPENDS_ON',
  'ENFORCES',
  'REFERENCES',
  'IMPLEMENTS',
  'VALIDATES',
  'CONTAINS',
]);

const MUTATION_EDGE_TYPES = new Set([
  'WRITES',
  'TRIGGERS',
  'PRODUCES',
  'UPDATES',
  'MODIFIES',
  'GENERATES',
]);

interface NeighborHop {
  neighborId: string;
  edge: GraphEdge;
}

function buildAdjacency(dataset: GraphDataset) {
  const nodeMap = new Map<string, GraphNode>();
  for (const node of dataset.nodes) {
    nodeMap.set(node.id, node);
  }

  const outgoing = new Map<string, NeighborHop[]>();
  const incoming = new Map<string, NeighborHop[]>();

  for (const node of dataset.nodes) {
    outgoing.set(node.id, []);
    incoming.set(node.id, []);
  }

  for (const edge of dataset.edges) {
    if (!nodeMap.has(edge.source) || !nodeMap.has(edge.target)) continue;
    outgoing.get(edge.source)?.push({ neighborId: edge.target, edge });
    incoming.get(edge.target)?.push({ neighborId: edge.source, edge });
  }

  return { nodeMap, outgoing, incoming };
}

function getNextAffectedHops(
  current: GraphNode,
  currentHop: number,
  outgoing: Map<string, NeighborHop[]>,
  incoming: Map<string, NeighborHop[]>
): NeighborHop[] {
  const hops: NeighborHop[] = [];
  const inEdges = incoming.get(current.id) ?? [];
  const outEdges = outgoing.get(current.id) ?? [];

  for (const item of inEdges) {
    const rel = item.edge.type.toUpperCase();
    // Anyone reading, writing, using, calling, enforcing, containing, or depending on `current` is affected.
    // To prevent noisy lateral fan-out across unrelated tables when hopping through a writer program,
    // we traverse incoming WRITES directly from data assets (Table/Field) and then continue up their callers/owners.
    if (DEPENDENCY_EDGE_TYPES.has(rel) || rel === 'WRITES' || !MUTATION_EDGE_TYPES.has(rel)) {
      hops.push(item);
    }
  }

  for (const item of outEdges) {
    const rel = item.edge.type.toUpperCase();
    const isCurrentDataAsset = current.type === 'Table' || current.type === 'Field';
    // Programs/rules that write or trigger downstream targets propagate impact to those targets.
    if (MUTATION_EDGE_TYPES.has(rel) && (!isCurrentDataAsset || currentHop === 0)) {
      hops.push(item);
    }
    // If a Table itself changes directly, its contained Fields are also affected.
    if (currentHop === 0 && current.type === 'Table' && rel === 'CONTAINS') {
      hops.push(item);
    }
  }

  return hops;
}

function getNextReliedOnHops(
  current: GraphNode,
  outgoing: Map<string, NeighborHop[]>,
  incoming: Map<string, NeighborHop[]>
): NeighborHop[] {
  const hops: NeighborHop[] = [];
  const outEdges = outgoing.get(current.id) ?? [];
  const inEdges = incoming.get(current.id) ?? [];

  for (const item of outEdges) {
    const rel = item.edge.type.toUpperCase();
    if (DEPENDENCY_EDGE_TYPES.has(rel) || rel === 'WRITES' || !MUTATION_EDGE_TYPES.has(rel)) {
      hops.push(item);
    }
  }

  // A Field relies on its parent Table via incoming CONTAINS; a Program relies on triggering rules.
  for (const item of inEdges) {
    const rel = item.edge.type.toUpperCase();
    if (rel === 'CONTAINS' && current.type === 'Field') {
      hops.push(item);
    }
    if (rel === 'TRIGGERS') {
      hops.push(item);
    }
  }

  return hops;
}

interface BfsTraversalResult {
  items: ImpactComponentItem[];
  paths: DependencyPath[];
  edgeIds: Set<string>;
}

function traverseDependencies(
  target: GraphNode,
  direction: 'affected' | 'reliedOn',
  maxDepth: number,
  nodeMap: Map<string, GraphNode>,
  outgoing: Map<string, NeighborHop[]>,
  incoming: Map<string, NeighborHop[]>
): BfsTraversalResult {
  interface QueueEntry {
    nodeId: string;
    hopDistance: number;
    pathIds: string[];
    pathNames: string[];
    pathTypes: string[];
    edgeIds: string[];
    edgeTypes: string[];
  }

  const visitedDepth = new Map<string, number>([[target.id, 0]]);
  const bestItemByNode = new Map<string, ImpactComponentItem>();
  const recordedPaths: DependencyPath[] = [];
  const usedEdgeIds = new Set<string>();

  const queue: QueueEntry[] = [
    {
      nodeId: target.id,
      hopDistance: 0,
      pathIds: [target.id],
      pathNames: [target.name],
      pathTypes: [target.type],
      edgeIds: [],
      edgeTypes: [],
    },
  ];

  while (queue.length > 0) {
    const currentEntry = queue.shift()!;
    if (currentEntry.hopDistance >= maxDepth) continue;

    const currentNode = nodeMap.get(currentEntry.nodeId);
    if (!currentNode) continue;

    const nextHops =
      direction === 'affected'
        ? getNextAffectedHops(currentNode, currentEntry.hopDistance, outgoing, incoming)
        : getNextReliedOnHops(currentNode, outgoing, incoming);

    for (const { neighborId, edge } of nextHops) {
      if (currentEntry.pathIds.includes(neighborId)) continue;
      const neighborNode = nodeMap.get(neighborId);
      if (!neighborNode) continue;

      const nextDepth = currentEntry.hopDistance + 1;
      const existingDepth = visitedDepth.get(neighborId);

      // Record shortest path and up to equal-shortest paths for visibility
      if (existingDepth !== undefined && existingDepth < nextDepth) {
        continue;
      }

      const nextPathIds = [...currentEntry.pathIds, neighborId];
      const nextPathNames = [...currentEntry.pathNames, neighborNode.name];
      const nextPathTypes = [...currentEntry.pathTypes, neighborNode.type];
      const nextEdgeIds = [...currentEntry.edgeIds, edge.id];
      const nextEdgeTypes = [...currentEntry.edgeTypes, edge.type];

      usedEdgeIds.add(edge.id);

      if (recordedPaths.length < 60) {
        recordedPaths.push({
          direction,
          hopDistance: nextDepth,
          nodeIds: nextPathIds,
          nodeNames: nextPathNames,
          nodeTypes: nextPathTypes,
          edgeIds: nextEdgeIds,
          edgeTypes: nextEdgeTypes,
        });
      }

      if (existingDepth === undefined) {
        visitedDepth.set(neighborId, nextDepth);
        bestItemByNode.set(neighborId, {
          node: neighborNode,
          hopDistance: nextDepth,
          direction,
          relationshipTypes: nextEdgeTypes,
          pathIds: nextPathIds,
          pathNames: nextPathNames,
          edgeIds: nextEdgeIds,
        });

        queue.push({
          nodeId: neighborId,
          hopDistance: nextDepth,
          pathIds: nextPathIds,
          pathNames: nextPathNames,
          pathTypes: nextPathTypes,
          edgeIds: nextEdgeIds,
          edgeTypes: nextEdgeTypes,
        });
      }
    }
  }

  const items = Array.from(bestItemByNode.values()).sort((a, b) => {
    if (a.hopDistance !== b.hopDistance) return a.hopDistance - b.hopDistance;
    return a.node.name.localeCompare(b.node.name);
  });

  return {
    items,
    paths: recordedPaths,
    edgeIds: usedEdgeIds,
  };
}

function calculateDeterministicRisk(
  target: GraphNode,
  affectedComponents: ImpactComponentItem[]
): { riskScore: number; riskLevel: RiskLevel; breakdown: ImpactRiskBreakdown } {
  let baseHopScore = 0;
  let typeImpactBonus = 0;
  let criticalityBonus = 0;
  let affectedApplications = 0;
  let affectedBusinessRules = 0;
  let affectedPrograms = 0;
  let affectedTablesAndFields = 0;

  for (const item of affectedComponents) {
    if (item.hopDistance === 1) baseHopScore += 1.5;
    else if (item.hopDistance === 2) baseHopScore += 0.75;
    else if (item.hopDistance === 3) baseHopScore += 0.4;
    else baseHopScore += 0.2;

    if (item.node.type === 'Application') {
      affectedApplications++;
      typeImpactBonus += 1.0;
    } else if (item.node.type === 'BusinessRule') {
      affectedBusinessRules++;
      typeImpactBonus += 0.5;
    } else if (item.node.type === 'Program') {
      affectedPrograms++;
      typeImpactBonus += 0.25;
    } else {
      affectedTablesAndFields++;
    }

    if (item.node.criticality === 'high') {
      criticalityBonus += 0.25;
    }
  }

  if (target.criticality === 'high' && affectedComponents.length > 0) {
    criticalityBonus += 0.5;
  }

  const rawScore = baseHopScore + typeImpactBonus + criticalityBonus;
  const riskScore = Math.round(rawScore);

  const riskLevel: RiskLevel =
    riskScore >= 10 ? 'High' : riskScore >= 4 ? 'Medium' : 'Low';

  return {
    riskScore,
    riskLevel,
    breakdown: {
      baseHopScore: Number(baseHopScore.toFixed(2)),
      typeImpactBonus: Number(typeImpactBonus.toFixed(2)),
      criticalityBonus: Number(criticalityBonus.toFixed(2)),
      affectedApplications,
      affectedBusinessRules,
      affectedPrograms,
      affectedTablesAndFields,
      formulaSummary:
        'Deterministic score = round(sum(hop_weight[1.5, 0.75, 0.4, 0.2]) + type_bonus[App +1.0, Rule +0.5, Program +0.25] + high_criticality_bonus[+0.25/node]); High >= 10, Medium 4-9, Low < 4.',
    },
  };
}

export function analyzeImpact(
  dataset: GraphDataset,
  targetNodeId: string,
  maxDepth = 4
): ImpactAnalysisResult {
  const clampedDepth = Math.max(1, Math.min(6, maxDepth));
  const { nodeMap, outgoing, incoming } = buildAdjacency(dataset);

  const target = nodeMap.get(targetNodeId);
  if (!target) {
    throw new Error(`Target component not found: ${targetNodeId}`);
  }

  const affected = traverseDependencies(
    target,
    'affected',
    clampedDepth,
    nodeMap,
    outgoing,
    incoming
  );

  const reliedOn = traverseDependencies(
    target,
    'reliedOn',
    clampedDepth,
    nodeMap,
    outgoing,
    incoming
  );

  const { riskScore, riskLevel, breakdown } = calculateDeterministicRisk(
    target,
    affected.items
  );

  const subgraphNodeIds = new Set<string>([target.id]);
  for (const item of affected.items) subgraphNodeIds.add(item.node.id);
  for (const item of reliedOn.items) subgraphNodeIds.add(item.node.id);

  const subgraphEdgeIds = new Set<string>([...affected.edgeIds, ...reliedOn.edgeIds]);
  const subgraphNodes = dataset.nodes.filter((n) => subgraphNodeIds.has(n.id));
  const subgraphEdges = dataset.edges.filter((e) => subgraphEdgeIds.has(e.id));

  const dependencyPaths = [...affected.paths, ...reliedOn.paths].sort((a, b) => {
    if (a.direction !== b.direction) return a.direction === 'affected' ? -1 : 1;
    if (a.hopDistance !== b.hopDistance) return a.hopDistance - b.hopDistance;
    return a.nodeNames.join('->').localeCompare(b.nodeNames.join('->'));
  });

  return {
    target,
    maxDepth: clampedDepth,
    totalImpacted: affected.items.length,
    totalReliedOn: reliedOn.items.length,
    riskScore,
    riskLevel,
    riskBreakdown: breakdown,
    affectedComponents: affected.items,
    reliedOnComponents: reliedOn.items,
    dependencyPaths,
    subgraph: {
      nodes: subgraphNodes,
      edges: subgraphEdges,
    },
  };
}
