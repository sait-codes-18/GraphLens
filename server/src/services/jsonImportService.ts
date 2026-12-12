import { z } from 'zod';
import type { ComponentType, GraphDataset, GraphEdge, GraphNode } from '../../../shared/types.js';

const RawObjectSchema = z.record(z.string(), z.unknown());

function normalizeComponentType(rawType: unknown, labels?: string[]): ComponentType {
  const candidate =
    typeof rawType === 'string' && rawType.trim()
      ? rawType.trim()
      : Array.isArray(labels) && labels.length > 0
        ? String(labels[0])
        : 'Program';

  const lower = candidate.toLowerCase().replace(/[\s_-]+/g, '');
  if (lower === 'application' || lower === 'app' || lower === 'system') return 'Application';
  if (lower === 'program' || lower === 'prog' || lower === 'module' || lower === 'job' || lower === 'service') {
    return 'Program';
  }
  if (lower === 'table' || lower === 'tbl' || lower === 'entity' || lower === 'dataset') return 'Table';
  if (lower === 'field' || lower === 'fld' || lower === 'column' || lower === 'attribute') return 'Field';
  if (lower === 'businessrule' || lower === 'rule' || lower === 'policy' || lower === 'validation') {
    return 'BusinessRule';
  }
  return candidate;
}

function normalizeCriticality(val: unknown): 'high' | 'medium' | 'low' | undefined {
  if (typeof val !== 'string') return undefined;
  const lower = val.trim().toLowerCase();
  if (lower === 'high' || lower === 'critical') return 'high';
  if (lower === 'medium' || lower === 'moderate') return 'medium';
  if (lower === 'low') return 'low';
  return undefined;
}

export interface JsonImportValidationError {
  errors: string[];
}

export function validateAndNormalizeJsonDataset(
  rawInput: unknown,
  fallbackName = 'Uploaded JSON Knowledge Graph'
): GraphDataset {
  const rootResult = RawObjectSchema.safeParse(rawInput);
  if (!rootResult.success) {
    throw new Error('JSON root must be an object containing nodes and edges/relationships.');
  }

  const root = rootResult.data;

  // Support Cytoscape `{ elements: { nodes, edges } }` as well as `{ nodes, edges }`, `{ nodes, relationships }`, `{ components, dependencies }`
  let rawNodes: unknown;
  let rawEdges: unknown;

  if (root.elements && typeof root.elements === 'object' && !Array.isArray(root.elements)) {
    const els = root.elements as Record<string, unknown>;
    rawNodes = els.nodes;
    rawEdges = els.edges ?? els.relationships;
  } else {
    rawNodes = root.nodes ?? root.components ?? root.entities;
    rawEdges = root.edges ?? root.relationships ?? root.links ?? root.dependencies;
  }

  if (!Array.isArray(rawNodes) || rawNodes.length === 0) {
    throw new Error(
      'Dataset must contain a non-empty "nodes" (or "components") array.'
    );
  }

  if (!Array.isArray(rawEdges)) {
    throw new Error(
      'Dataset must contain an "edges" (or "relationships" / "links") array.'
    );
  }

  const errors: string[] = [];
  const normalizedNodes: GraphNode[] = [];
  const idSet = new Set<string>();
  const nameToIdMap = new Map<string, string>();

  rawNodes.forEach((entry, index) => {
    const objParse = RawObjectSchema.safeParse(entry);
    if (!objParse.success) {
      errors.push(`Node at index ${index} must be a JSON object.`);
      return;
    }

    // Unwrap Cytoscape `{ data: { ... } }` format if present
    const raw =
      objParse.data.data &&
      typeof objParse.data.data === 'object' &&
      !Array.isArray(objParse.data.data)
        ? (objParse.data.data as Record<string, unknown>)
        : objParse.data;

    const properties =
      raw.properties && typeof raw.properties === 'object' && !Array.isArray(raw.properties)
        ? (raw.properties as Record<string, unknown>)
        : {};

    const rawId = raw.id ?? raw.identity ?? raw.key ?? raw.name ?? raw.label;
    if (rawId === undefined || rawId === null || String(rawId).trim() === '') {
      errors.push(`Node at index ${index} is missing a valid "id" or "name".`);
      return;
    }

    const id = String(rawId).trim();
    if (idSet.has(id)) {
      errors.push(`Duplicate node id "${id}" at index ${index}.`);
      return;
    }
    idSet.add(id);

    const name = String(raw.name ?? raw.label ?? properties.name ?? id).trim();
    const labels = Array.isArray(raw.labels) ? raw.labels.map(String) : undefined;
    const type = normalizeComponentType(raw.type ?? raw.kind ?? raw.category ?? properties.type, labels);

    const description = String(
      raw.description ?? properties.description ?? `${type} component ${name}`
    ).trim();

    const domain =
      typeof (raw.domain ?? properties.domain) === 'string'
        ? String(raw.domain ?? properties.domain).trim()
        : undefined;

    const group =
      typeof (raw.group ?? properties.group ?? domain) === 'string'
        ? String(raw.group ?? properties.group ?? domain).trim()
        : type;

    const owner =
      typeof (raw.owner ?? properties.owner) === 'string'
        ? String(raw.owner ?? properties.owner).trim()
        : undefined;

    const criticality = normalizeCriticality(raw.criticality ?? properties.criticality);

    const node: GraphNode = {
      id,
      name,
      type,
      description,
      domain,
      group,
      criticality,
      owner,
      labels: labels ?? [type],
      properties,
    };

    normalizedNodes.push(node);
    if (!nameToIdMap.has(name.toLowerCase())) {
      nameToIdMap.set(name.toLowerCase(), id);
    }
  });

  const normalizedEdges: GraphEdge[] = [];
  const edgeIds = new Set<string>();

  rawEdges.forEach((entry, index) => {
    const objParse = RawObjectSchema.safeParse(entry);
    if (!objParse.success) {
      errors.push(`Edge at index ${index} must be a JSON object.`);
      return;
    }

    const raw =
      objParse.data.data &&
      typeof objParse.data.data === 'object' &&
      !Array.isArray(objParse.data.data)
        ? (objParse.data.data as Record<string, unknown>)
        : objParse.data;

    const rawSource = raw.source ?? raw.from ?? raw.start ?? raw.startNode;
    const rawTarget = raw.target ?? raw.to ?? raw.end ?? raw.endNode;

    if (rawSource === undefined || rawTarget === undefined) {
      errors.push(`Edge at index ${index} must specify "source" and "target".`);
      return;
    }

    const sourceKey = String(rawSource).trim();
    const targetKey = String(rawTarget).trim();

    const resolvedSource = idSet.has(sourceKey)
      ? sourceKey
      : nameToIdMap.get(sourceKey.toLowerCase());
    const resolvedTarget = idSet.has(targetKey)
      ? targetKey
      : nameToIdMap.get(targetKey.toLowerCase());

    if (!resolvedSource) {
      errors.push(`Edge at index ${index} references unknown source node "${sourceKey}".`);
      return;
    }
    if (!resolvedTarget) {
      errors.push(`Edge at index ${index} references unknown target node "${targetKey}".`);
      return;
    }

    const relType = String(
      raw.type ?? raw.relationship ?? raw.label ?? 'DEPENDS_ON'
    )
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '_');

    let edgeId = raw.id ? String(raw.id).trim() : `edge-${index + 1}`;
    if (edgeIds.has(edgeId)) {
      edgeId = `${edgeId}-${index + 1}`;
    }
    edgeIds.add(edgeId);

    const properties =
      raw.properties && typeof raw.properties === 'object' && !Array.isArray(raw.properties)
        ? (raw.properties as Record<string, unknown>)
        : undefined;

    normalizedEdges.push({
      id: edgeId,
      source: resolvedSource,
      target: resolvedTarget,
      type: relType,
      label: typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim() : relType,
      properties,
    });
  });

  if (errors.length > 0) {
    const preview = errors.slice(0, 8).join(' | ');
    const extra = errors.length > 8 ? ` (+${errors.length - 8} more validation errors)` : '';
    throw new Error(`JSON import validation failed: ${preview}${extra}`);
  }

  return {
    name:
      typeof root.name === 'string' && root.name.trim()
        ? root.name.trim()
        : fallbackName,
    description:
      typeof root.description === 'string' ? root.description.trim() : undefined,
    nodes: normalizedNodes,
    edges: normalizedEdges,
  };
}
