import neo4j, { Driver, Integer, Node as NeoNode, Path as NeoPath, Relationship as NeoRel } from 'neo4j-driver';
import type {
  ComponentType,
  GraphDataset,
  GraphEdge,
  GraphNode,
  GraphSchemaLabelInfo,
  GraphSchemaRelInfo,
  GraphSchemaSummary,
  NodeInspectorDetails,
} from '../../../shared/types.js';
import { analyzeImpact } from './impactEngine.js';

export interface Neo4jConnectionConfig {
  uri: string;
  database: string;
  username: string;
  password: string;
}

function toPlainValue(val: unknown): unknown {
  if (val === null || val === undefined) return val;
  if (neo4j.isInt(val)) {
    return (val as Integer).inSafeRange() ? (val as Integer).toNumber() : (val as Integer).toString();
  }
  if (Array.isArray(val)) return val.map(toPlainValue);
  if (typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = toPlainValue(v);
    }
    return out;
  }
  return val;
}

function inferPrimaryType(labels: string[], props: Record<string, unknown>): ComponentType {
  const candidates = [...labels, typeof props.type === 'string' ? props.type : ''].filter(Boolean);
  for (const c of candidates) {
    const lower = c.toLowerCase().replace(/[\s_-]+/g, '');
    if (lower === 'application' || lower === 'app') return 'Application';
    if (lower === 'program' || lower === 'prog' || lower === 'module') return 'Program';
    if (lower === 'table' || lower === 'tbl' || lower === 'entity') return 'Table';
    if (lower === 'field' || lower === 'fld' || lower === 'column') return 'Field';
    if (lower === 'businessrule' || lower === 'rule') return 'BusinessRule';
  }
  return labels[0] ?? (typeof props.type === 'string' ? props.type : 'Component');
}

function convertNeoNode(node: NeoNode): GraphNode {
  const props = toPlainValue(node.properties) as Record<string, unknown>;
  const labels = node.labels ?? [];
  const id = String(node.elementId ?? props.id ?? node.identity);
  const type = inferPrimaryType(labels, props);
  const name = String(props.name ?? props.title ?? props.code ?? props.id ?? id);
  const description = String(
    props.description ?? props.summary ?? `${type} component ${name}`
  );
  const criticalityRaw = typeof props.criticality === 'string' ? props.criticality.toLowerCase() : undefined;
  const criticality =
    criticalityRaw === 'high' || criticalityRaw === 'medium' || criticalityRaw === 'low'
      ? criticalityRaw
      : undefined;

  return {
    id,
    name,
    type,
    description,
    domain: typeof props.domain === 'string' ? props.domain : undefined,
    group: typeof props.group === 'string' ? props.group : typeof props.domain === 'string' ? props.domain : type,
    criticality,
    owner: typeof props.owner === 'string' ? props.owner : undefined,
    labels,
    properties: props,
  };
}

function convertNeoRelationship(rel: NeoRel): GraphEdge {
  const props = toPlainValue(rel.properties) as Record<string, unknown>;
  const id = String(rel.elementId ?? rel.identity);
  const source = String(rel.startNodeElementId ?? rel.start);
  const target = String(rel.endNodeElementId ?? rel.end);
  return {
    id,
    source,
    target,
    type: rel.type,
    label: rel.type,
    properties: props,
  };
}

function extractGraphElementsFromRecordValue(
  val: unknown,
  nodeMap: Map<string, GraphNode>,
  edgeMap: Map<string, GraphEdge>
): unknown {
  if (neo4j.isNode(val)) {
    const gn = convertNeoNode(val);
    nodeMap.set(gn.id, gn);
    return `${gn.name} (${gn.type})`;
  }
  if (neo4j.isRelationship(val)) {
    const ge = convertNeoRelationship(val);
    edgeMap.set(ge.id, ge);
    return ge.type;
  }
  if (neo4j.isPath(val)) {
    const path = val as NeoPath;
    if (path.start) {
      const sn = convertNeoNode(path.start);
      nodeMap.set(sn.id, sn);
    }
    for (const seg of path.segments) {
      const startN = convertNeoNode(seg.start);
      const endN = convertNeoNode(seg.end);
      const edge = convertNeoRelationship(seg.relationship);
      nodeMap.set(startN.id, startN);
      nodeMap.set(endN.id, endN);
      edgeMap.set(edge.id, edge);
    }
    return path.segments.map((s) => `${convertNeoNode(s.start).name} -[${s.relationship.type}]-> ${convertNeoNode(s.end).name}`).join(' | ');
  }
  if (Array.isArray(val)) {
    return val.map((item) => extractGraphElementsFromRecordValue(item, nodeMap, edgeMap));
  }
  return toPlainValue(val);
}

async function withDriver<T>(
  config: Neo4jConnectionConfig,
  fn: (driver: Driver) => Promise<T>
): Promise<T> {
  const driver = neo4j.driver(
    config.uri,
    neo4j.auth.basic(config.username, config.password),
    {
      connectionTimeout: 6000,
      maxConnectionLifetime: 30000,
    }
  );
  try {
    return await fn(driver);
  } finally {
    await driver.close();
  }
}

export async function testNeo4jConnection(
  config: Neo4jConnectionConfig
): Promise<{ connected: boolean; serverVersion: string }> {
  return withDriver(config, async (driver) => {
    const serverInfo = await driver.getServerInfo({ database: config.database });
    const session = driver.session({
      database: config.database,
      defaultAccessMode: neo4j.session.READ,
    });
    try {
      await session.executeRead((tx) => tx.run('RETURN 1 AS ok'), { timeout: 5000 });
      return {
        connected: true,
        serverVersion: serverInfo.agent ?? 'Neo4j',
      };
    } finally {
      await session.close();
    }
  });
}

export async function readNeo4jSchema(
  config: Neo4jConnectionConfig
): Promise<GraphSchemaSummary> {
  return withDriver(config, async (driver) => {
    const session = driver.session({
      database: config.database,
      defaultAccessMode: neo4j.session.READ,
    });
    try {
      const labelRes = await session.executeRead(
        (tx) =>
          tx.run(
            'MATCH (n) UNWIND labels(n) AS lbl WITH lbl, collect(keys(n)) AS propLists, count(n) AS cnt RETURN lbl, cnt, propLists LIMIT 100'
          ),
        { timeout: 6000 }
      );

      const nodeLabels: GraphSchemaLabelInfo[] = labelRes.records.map((rec) => {
        const label = String(rec.get('lbl'));
        const countVal = toPlainValue(rec.get('cnt'));
        const propLists = rec.get('propLists') as string[][];
        const props = new Set<string>();
        for (const list of propLists ?? []) {
          for (const k of list ?? []) props.add(k);
        }
        return {
          label,
          count: typeof countVal === 'number' ? countVal : 0,
          properties: Array.from(props),
        };
      });

      const relRes = await session.executeRead(
        (tx) =>
          tx.run(
            'MATCH (a)-[r]->(b) RETURN type(r) AS relType, count(r) AS cnt, collect(DISTINCT head(labels(a))) AS fromLabels, collect(DISTINCT head(labels(b))) AS toLabels LIMIT 100'
          ),
        { timeout: 6000 }
      );

      const relationshipTypes: GraphSchemaRelInfo[] = relRes.records.map((rec) => ({
        type: String(rec.get('relType')),
        count: Number(toPlainValue(rec.get('cnt')) ?? 0),
        fromLabels: (rec.get('fromLabels') as string[]).filter(Boolean),
        toLabels: (rec.get('toLabels') as string[]).filter(Boolean),
      }));

      const sampleRes = await session.executeRead(
        (tx) => tx.run('MATCH (n) WHERE n.name IS NOT NULL RETURN n.name AS name LIMIT 30'),
        { timeout: 5000 }
      );
      const sampleNodeNames = sampleRes.records.map((r) => String(r.get('name')));

      return {
        sourceType: 'neo4j',
        sourceName: `${config.database} @ ${config.uri}`,
        nodeLabels,
        relationshipTypes,
        sampleNodeNames,
      };
    } finally {
      await session.close();
    }
  });
}

export async function fetchNeo4jSnapshot(
  config: Neo4jConnectionConfig,
  limit = 250
): Promise<GraphDataset> {
  return withDriver(config, async (driver) => {
    const session = driver.session({
      database: config.database,
      defaultAccessMode: neo4j.session.READ,
    });
    try {
      const nodeMap = new Map<string, GraphNode>();
      const edgeMap = new Map<string, GraphEdge>();

      const nodeRes = await session.executeRead(
        (tx) => tx.run('MATCH (n) RETURN n LIMIT $limit', { limit: neo4j.int(limit) }),
        { timeout: 8000 }
      );
      for (const rec of nodeRes.records) {
        const node = rec.get('n');
        if (neo4j.isNode(node)) {
          const gn = convertNeoNode(node);
          nodeMap.set(gn.id, gn);
        }
      }

      const ids = Array.from(nodeMap.keys());
      if (ids.length > 0) {
        const edgeRes = await session.executeRead(
          (tx) =>
            tx.run(
              'MATCH (a)-[r]->(b) WHERE elementId(a) IN $ids AND elementId(b) IN $ids RETURN r LIMIT $edgeLimit',
              { ids, edgeLimit: neo4j.int(limit * 4) }
            ),
          { timeout: 8000 }
        );
        for (const rec of edgeRes.records) {
          const rel = rec.get('r');
          if (neo4j.isRelationship(rel)) {
            const ge = convertNeoRelationship(rel);
            edgeMap.set(ge.id, ge);
          }
        }
      }

      return {
        name: `Neo4j (${config.database})`,
        description: `Live Neo4j graph connected via ${config.uri}`,
        nodes: Array.from(nodeMap.values()),
        edges: Array.from(edgeMap.values()),
      };
    } finally {
      await session.close();
    }
  });
}

export async function executeNeo4jReadOnlyCypher(
  config: Neo4jConnectionConfig,
  cypher: string,
  timeoutMs = 8000,
  maxResults = 250
): Promise<{
  nodes: GraphNode[];
  edges: GraphEdge[];
  rows: Array<Record<string, unknown>>;
}> {
  return withDriver(config, async (driver) => {
    const session = driver.session({
      database: config.database,
      defaultAccessMode: neo4j.session.READ,
    });
    try {
      const res = await session.executeRead((tx) => tx.run(cypher), {
        timeout: timeoutMs,
      });

      const nodeMap = new Map<string, GraphNode>();
      const edgeMap = new Map<string, GraphEdge>();
      const rows: Array<Record<string, unknown>> = [];

      for (const rec of res.records.slice(0, maxResults)) {
        const row: Record<string, unknown> = {};
        for (const key of rec.keys) {
          const keyStr = String(key);
          row[keyStr] = extractGraphElementsFromRecordValue(
            rec.get(key),
            nodeMap,
            edgeMap
          );
        }
        rows.push(row);
      }

      // Fetch missing edges between returned nodes so visualization shows full context
      const nodeIds = Array.from(nodeMap.keys());
      if (nodeIds.length > 1 && edgeMap.size === 0) {
        const relRes = await session.executeRead(
          (tx) =>
            tx.run(
              'MATCH (a)-[r]->(b) WHERE elementId(a) IN $ids AND elementId(b) IN $ids RETURN r LIMIT 250',
              { ids: nodeIds }
            ),
          { timeout: timeoutMs }
        );
        for (const rec of relRes.records) {
          const rel = rec.get('r');
          if (neo4j.isRelationship(rel)) {
            const ge = convertNeoRelationship(rel);
            edgeMap.set(ge.id, ge);
          }
        }
      }

      return {
        nodes: Array.from(nodeMap.values()),
        edges: Array.from(edgeMap.values()),
        rows,
      };
    } finally {
      await session.close();
    }
  });
}

export async function fetchNeo4jNodeNeighbors(
  config: Neo4jConnectionConfig,
  nodeId: string
): Promise<{ nodes: GraphNode[]; edges: GraphEdge[] }> {
  return withDriver(config, async (driver) => {
    const session = driver.session({
      database: config.database,
      defaultAccessMode: neo4j.session.READ,
    });
    try {
      const res = await session.executeRead(
        (tx) =>
          tx.run(
            'MATCH (n) WHERE elementId(n) = $id OPTIONAL MATCH (n)-[r]-(m) RETURN n, r, m LIMIT 150',
            { id: nodeId }
          ),
        { timeout: 6000 }
      );
      const nodeMap = new Map<string, GraphNode>();
      const edgeMap = new Map<string, GraphEdge>();
      for (const rec of res.records) {
        extractGraphElementsFromRecordValue(rec.get('n'), nodeMap, edgeMap);
        if (rec.get('r')) extractGraphElementsFromRecordValue(rec.get('r'), nodeMap, edgeMap);
        if (rec.get('m')) extractGraphElementsFromRecordValue(rec.get('m'), nodeMap, edgeMap);
      }
      return {
        nodes: Array.from(nodeMap.values()),
        edges: Array.from(edgeMap.values()),
      };
    } finally {
      await session.close();
    }
  });
}

export async function fetchNeo4jImpactAnalysis(
  config: Neo4jConnectionConfig,
  nodeId: string,
  maxDepth = 4
) {
  const depth = Math.max(1, Math.min(6, maxDepth));
  const subgraph: GraphDataset = await withDriver(config, async (driver) => {
    const session = driver.session({
      database: config.database,
      defaultAccessMode: neo4j.session.READ,
    });
    try {
      const res = await session.executeRead(
        (tx) =>
          tx.run(
            `MATCH (target) WHERE elementId(target) = $id
             OPTIONAL MATCH p = (target)-[*1..${depth}]-(other)
             RETURN target, p LIMIT 400`,
            { id: nodeId }
          ),
        { timeout: 8000 }
      );
      const nodeMap = new Map<string, GraphNode>();
      const edgeMap = new Map<string, GraphEdge>();
      for (const rec of res.records) {
        extractGraphElementsFromRecordValue(rec.get('target'), nodeMap, edgeMap);
        if (rec.get('p')) {
          extractGraphElementsFromRecordValue(rec.get('p'), nodeMap, edgeMap);
        }
      }
      return {
        name: `Neo4j (${config.database})`,
        nodes: Array.from(nodeMap.values()),
        edges: Array.from(edgeMap.values()),
      };
    } finally {
      await session.close();
    }
  });

  return analyzeImpact(subgraph, nodeId, depth);
}

export async function fetchNeo4jInspectorDetails(
  config: Neo4jConnectionConfig,
  nodeId: string,
  defaultImpactDepth = 4
): Promise<NodeInspectorDetails> {
  const neighbors = await fetchNeo4jNodeNeighbors(config, nodeId);
  const center = neighbors.nodes.find((n) => n.id === nodeId);
  if (!center) {
    throw new Error(`Neo4j node not found: ${nodeId}`);
  }
  const nodeMap = new Map(neighbors.nodes.map((n) => [n.id, n]));
  const incomingRelationships = neighbors.edges
    .filter((e) => e.target === nodeId)
    .map((edge) => ({ edge, sourceNode: nodeMap.get(edge.source)! }))
    .filter((item) => Boolean(item.sourceNode));
  const outgoingRelationships = neighbors.edges
    .filter((e) => e.source === nodeId)
    .map((edge) => ({ edge, targetNode: nodeMap.get(edge.target)! }))
    .filter((item) => Boolean(item.targetNode));
  const connectedComponents = neighbors.nodes.filter((n) => n.id !== nodeId);

  const impact = await fetchNeo4jImpactAnalysis(config, nodeId, defaultImpactDepth);

  return {
    node: center,
    incomingRelationships,
    outgoingRelationships,
    connectedComponents,
    quickImpact: {
      affectedCount: impact.totalImpacted,
      reliedOnCount: impact.totalReliedOn,
      riskScore: impact.riskScore,
      riskLevel: impact.riskLevel,
    },
  };
}
