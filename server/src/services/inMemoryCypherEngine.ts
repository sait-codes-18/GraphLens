import type { GraphDataset, GraphEdge, GraphNode } from '../../../shared/types.js';

interface NodeSpec {
  variable: string;
  labels: string[];
  props: Record<string, unknown>;
}

interface EdgeSpec {
  variable?: string;
  types: string[];
  direction: 'out' | 'in' | 'both';
  minHops: number;
  maxHops: number;
}

interface PatternChain {
  pathVariable?: string;
  nodes: NodeSpec[];
  edges: EdgeSpec[];
}

type Binding = Record<string, GraphNode | GraphEdge | { nodes: GraphNode[]; edges: GraphEdge[] } | undefined>;

export interface InMemoryCypherResult {
  nodes: GraphNode[];
  edges: GraphEdge[];
  rows: Array<Record<string, unknown>>;
}

function splitTopLevel(input: string, delimiter: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depthParen = 0;
  let depthBracket = 0;
  let depthBrace = 0;
  let quote: string | null = null;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      current += ch;
      if (ch === '\\' && i + 1 < input.length) {
        current += input[i + 1];
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }

    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      current += ch;
      continue;
    }

    if (ch === '(') depthParen++;
    else if (ch === ')') depthParen--;
    else if (ch === '[') depthBracket++;
    else if (ch === ']') depthBracket--;
    else if (ch === '{') depthBrace++;
    else if (ch === '}') depthBrace--;

    if (
      depthParen === 0 &&
      depthBracket === 0 &&
      depthBrace === 0 &&
      input.slice(i, i + delimiter.length) === delimiter
    ) {
      parts.push(current.trim());
      current = '';
      i += delimiter.length - 1;
      continue;
    }

    current += ch;
  }

  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseLiteralValue(raw: string): unknown {
  const t = raw.trim();
  if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))) {
    return t.slice(1, -1).replace(/\\(['"])/g, '$1');
  }
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  if (/^true$/i.test(t)) return true;
  if (/^false$/i.test(t)) return false;
  if (/^null$/i.test(t)) return null;
  if (t.startsWith('[') && t.endsWith(']')) {
    return splitTopLevel(t.slice(1, -1), ',').map(parseLiteralValue);
  }
  return t;
}

function parseNodeSpec(rawInside: string, fallbackIdx: number): NodeSpec {
  let s = rawInside.trim();
  let props: Record<string, unknown> = {};

  const braceIdx = s.indexOf('{');
  if (braceIdx !== -1 && s.endsWith('}')) {
    const propText = s.slice(braceIdx + 1, -1).trim();
    s = s.slice(0, braceIdx).trim();
    for (const pair of splitTopLevel(propText, ',')) {
      const colonIdx = pair.indexOf(':');
      if (colonIdx !== -1) {
        const key = pair.slice(0, colonIdx).trim().replace(/^`|`$/g, '');
        const val = parseLiteralValue(pair.slice(colonIdx + 1));
        props[key] = val;
      }
    }
  }

  const colonParts = s.split(':').map((p) => p.trim()).filter(Boolean);
  let variable = '';
  let labels: string[] = [];

  if (s.startsWith(':')) {
    labels = colonParts;
    variable = `_anon_${fallbackIdx}`;
  } else if (colonParts.length > 0) {
    variable = colonParts[0];
    labels = colonParts.slice(1);
  } else {
    variable = `_anon_${fallbackIdx}`;
  }

  return { variable, labels, props };
}

function parseEdgeSpec(rawConnector: string): EdgeSpec {
  const trimmed = rawConnector.trim();
  let direction: 'out' | 'in' | 'both' = 'both';
  if (trimmed.endsWith('->')) direction = 'out';
  else if (trimmed.startsWith('<-')) direction = 'in';

  const bracketMatch = trimmed.match(/\[([\s\S]*)\]/);
  if (!bracketMatch) {
    return { types: [], direction, minHops: 1, maxHops: 1 };
  }

  let inner = bracketMatch[1].trim();
  let minHops = 1;
  let maxHops = 1;

  const hopMatch = inner.match(/\*(\d+)?(?:\.\.(\d+)?)?$/);
  if (hopMatch) {
    inner = inner.slice(0, hopMatch.index).trim();
    if (hopMatch[1] && !hopMatch[2] && !hopMatch[0].includes('..')) {
      minHops = Number.parseInt(hopMatch[1], 10);
      maxHops = minHops;
    } else {
      minHops = hopMatch[1] ? Number.parseInt(hopMatch[1], 10) : 1;
      maxHops = hopMatch[2] ? Math.min(6, Number.parseInt(hopMatch[2], 10)) : 4;
    }
  }

  let variable: string | undefined;
  let types: string[] = [];

  const colonIdx = inner.indexOf(':');
  if (colonIdx === -1) {
    if (inner) variable = inner;
  } else {
    const left = inner.slice(0, colonIdx).trim();
    if (left) variable = left;
    const right = inner.slice(colonIdx + 1).trim();
    types = right
      .split('|')
      .map((t) => t.replace(/^:/, '').trim().toUpperCase())
      .filter(Boolean);
  }

  return { variable, types, direction, minHops, maxHops };
}

function parsePatternChain(patternRaw: string, startAnonIdx: number): PatternChain {
  let working = patternRaw.trim();
  let pathVariable: string | undefined;

  const eqMatch = working.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(\([\s\S]*)$/);
  if (eqMatch) {
    pathVariable = eqMatch[1];
    working = eqMatch[2].trim();
  }

  const nodes: NodeSpec[] = [];
  const edges: EdgeSpec[] = [];

  let i = 0;
  let anonIdx = startAnonIdx;

  while (i < working.length) {
    while (i < working.length && /\s/.test(working[i])) i++;
    if (working[i] !== '(') break;

    // Parse (...) node
    let depth = 0;
    let quote: string | null = null;
    const start = i + 1;
    while (i < working.length) {
      const ch = working[i];
      if (quote) {
        if (ch === '\\') {
          i += 2;
          continue;
        }
        if (ch === quote) quote = null;
      } else {
        if (ch === "'" || ch === '"' || ch === '`') quote = ch;
        else if (ch === '(') depth++;
        else if (ch === ')') {
          depth--;
          if (depth === 0) {
            nodes.push(parseNodeSpec(working.slice(start, i), anonIdx++));
            i++;
            break;
          }
        }
      }
      i++;
    }

    while (i < working.length && /\s/.test(working[i])) i++;
    if (i >= working.length) break;

    // Parse edge connector until next '('
    const edgeStart = i;
    let bracketDepth = 0;
    quote = null;
    while (i < working.length) {
      const ch = working[i];
      if (quote) {
        if (ch === '\\') {
          i += 2;
          continue;
        }
        if (ch === quote) quote = null;
      } else {
        if (ch === "'" || ch === '"' || ch === '`') quote = ch;
        else if (ch === '[') bracketDepth++;
        else if (ch === ']') bracketDepth--;
        else if (ch === '(' && bracketDepth === 0) break;
      }
      i++;
    }

    const edgeToken = working.slice(edgeStart, i).trim();
    if (edgeToken) {
      edges.push(parseEdgeSpec(edgeToken));
    }
  }

  return { pathVariable, nodes, edges };
}

function getNodeProperty(node: GraphNode, prop: string): unknown {
  if (prop === 'id') return node.id;
  if (prop === 'name') return node.name;
  if (prop === 'type') return node.type;
  if (prop === 'description') return node.description;
  if (prop === 'domain') return node.domain;
  if (prop === 'group') return node.group;
  if (prop === 'criticality') return node.criticality;
  if (prop === 'owner') return node.owner;
  return node.properties?.[prop];
}

function nodeMatchesSpec(node: GraphNode, spec: NodeSpec): boolean {
  if (spec.labels.length > 0) {
    const nodeLabels = new Set([
      node.type.toLowerCase(),
      ...(node.labels ?? []).map((l) => l.toLowerCase()),
    ]);
    const matchesLabel = spec.labels.some((lbl) => nodeLabels.has(lbl.toLowerCase()));
    if (!matchesLabel) return false;
  }

  for (const [k, v] of Object.entries(spec.props)) {
    const actual = getNodeProperty(node, k);
    if (typeof actual === 'string' && typeof v === 'string') {
      if (actual.toLowerCase() !== v.toLowerCase()) return false;
    } else if (actual !== v) {
      return false;
    }
  }

  return true;
}

function evalExpression(exprRaw: string, binding: Binding): unknown {
  const expr = exprRaw.trim();

  // Parenthesized expression
  if (expr.startsWith('(') && expr.endsWith(')')) {
    let depth = 0;
    let isWrapped = true;
    for (let i = 0; i < expr.length - 1; i++) {
      if (expr[i] === '(') depth++;
      else if (expr[i] === ')') {
        depth--;
        if (depth === 0) {
          isWrapped = false;
          break;
        }
      }
    }
    if (isWrapped) return evalExpression(expr.slice(1, -1), binding);
  }

  // Function calls: toLower(...), toUpper(...), type(...), labels(...), id(...), coalesce(...)
  const fnMatch = expr.match(/^([A-Za-z_][A-Za-z0-9_]*)\(([\s\S]*)\)$/);
  if (fnMatch) {
    const fnName = fnMatch[1].toLowerCase();
    const args = splitTopLevel(fnMatch[2], ',').map((a) => evalExpression(a, binding));
    if (fnName === 'tolower') return args[0] == null ? null : String(args[0]).toLowerCase();
    if (fnName === 'toupper') return args[0] == null ? null : String(args[0]).toUpperCase();
    if (fnName === 'trim') return args[0] == null ? null : String(args[0]).trim();
    if (fnName === 'type') {
      const val = args[0] as GraphEdge | undefined;
      return val && 'source' in val ? val.type : null;
    }
    if (fnName === 'labels') {
      const val = args[0] as GraphNode | undefined;
      return val && 'type' in val ? [val.type, ...(val.labels ?? [])] : [];
    }
    if (fnName === 'id' || fnName === 'elementid') {
      const val = args[0] as GraphNode | GraphEdge | undefined;
      return val && 'id' in val ? val.id : null;
    }
    if (fnName === 'coalesce') {
      return args.find((a) => a !== undefined && a !== null) ?? null;
    }
  }

  // Property access: var.prop
  const propMatch = expr.match(/^([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*)$/);
  if (propMatch) {
    const target = binding[propMatch[1]];
    if (!target || Array.isArray(target)) return undefined;
    if ('source' in target) {
      if (propMatch[2] === 'type') return target.type;
      return target.properties?.[propMatch[2]];
    }
    if ('name' in target) {
      return getNodeProperty(target, propMatch[2]);
    }
    return undefined;
  }

  // Bare variable
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(expr) && expr in binding) {
    return binding[expr];
  }

  return parseLiteralValue(expr);
}

function splitBooleanTopLevel(expr: string, keyword: 'OR' | 'AND'): string[] {
  const parts: string[] = [];
  let current = '';
  let depthParen = 0;
  let depthBracket = 0;
  let quote: string | null = null;
  const kwRegex = new RegExp(`^\\s+${keyword}\\s+`, 'i');

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (quote) {
      current += ch;
      if (ch === '\\' && i + 1 < expr.length) {
        current += expr[i + 1];
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === '(') depthParen++;
    else if (ch === ')') depthParen--;
    else if (ch === '[') depthBracket++;
    else if (ch === ']') depthBracket--;

    if (depthParen === 0 && depthBracket === 0) {
      const m = expr.slice(i).match(kwRegex);
      if (m) {
        parts.push(current.trim());
        current = '';
        i += m[0].length - 1;
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function evalWhereClause(whereExpr: string, binding: Binding): boolean {
  const expr = whereExpr.trim();
  if (!expr) return true;

  // Strip redundant outer parens
  if (expr.startsWith('(') && expr.endsWith(')')) {
    let depth = 0;
    let wrapped = true;
    for (let i = 0; i < expr.length - 1; i++) {
      if (expr[i] === '(') depth++;
      else if (expr[i] === ')') {
        depth--;
        if (depth === 0) {
          wrapped = false;
          break;
        }
      }
    }
    if (wrapped) return evalWhereClause(expr.slice(1, -1), binding);
  }

  const orParts = splitBooleanTopLevel(expr, 'OR');
  if (orParts.length > 1) {
    return orParts.some((part) => evalWhereClause(part, binding));
  }

  const andParts = splitBooleanTopLevel(expr, 'AND');
  if (andParts.length > 1) {
    return andParts.every((part) => evalWhereClause(part, binding));
  }

  if (/^NOT\s+/i.test(expr)) {
    return !evalWhereClause(expr.replace(/^NOT\s+/i, ''), binding);
  }

  // IS NOT NULL / IS NULL
  if (/\s+IS\s+NOT\s+NULL$/i.test(expr)) {
    const lhs = evalExpression(expr.replace(/\s+IS\s+NOT\s+NULL$/i, ''), binding);
    return lhs !== null && lhs !== undefined;
  }
  if (/\s+IS\s+NULL$/i.test(expr)) {
    const lhs = evalExpression(expr.replace(/\s+IS\s+NULL$/i, ''), binding);
    return lhs === null || lhs === undefined;
  }

  // Label check: var:Label
  const labelPred = expr.match(/^([A-Za-z_][A-Za-z0-9_]*):([A-Za-z_][A-Za-z0-9_]*)$/);
  if (labelPred) {
    const node = binding[labelPred[1]] as GraphNode | undefined;
    if (!node || !('type' in node)) return false;
    return (
      node.type.toLowerCase() === labelPred[2].toLowerCase() ||
      (node.labels ?? []).some((l) => l.toLowerCase() === labelPred[2].toLowerCase())
    );
  }

  // Binary operators
  const opMatch = expr.match(
    /^([\s\S]+?)\s+(CONTAINS|STARTS\s+WITH|ENDS\s+WITH|IN|=~|<>|!=|<=|>=|=|<|>)\s+([\s\S]+)$/i
  );
  if (opMatch) {
    const lhs = evalExpression(opMatch[1], binding);
    const op = opMatch[2].replace(/\s+/g, ' ').toUpperCase();
    const rhs = evalExpression(opMatch[3], binding);

    if (op === 'IN') {
      if (!Array.isArray(rhs)) return false;
      return rhs.some((item) => String(item).toLowerCase() === String(lhs ?? '').toLowerCase());
    }
    if (lhs === undefined || lhs === null) return false;

    const lhsStr = String(lhs);
    const rhsStr = String(rhs ?? '');

    if (op === 'CONTAINS') return lhsStr.toLowerCase().includes(rhsStr.toLowerCase());
    if (op === 'STARTS WITH') return lhsStr.toLowerCase().startsWith(rhsStr.toLowerCase());
    if (op === 'ENDS WITH') return lhsStr.toLowerCase().endsWith(rhsStr.toLowerCase());
    if (op === '=~') {
      try {
        return new RegExp(rhsStr, 'i').test(lhsStr);
      } catch {
        return false;
      }
    }
    if (op === '=') {
      if (typeof lhs === 'number' && typeof rhs === 'number') return lhs === rhs;
      return lhsStr.toLowerCase() === rhsStr.toLowerCase();
    }
    if (op === '<>' || op === '!=') {
      if (typeof lhs === 'number' && typeof rhs === 'number') return lhs !== rhs;
      return lhsStr.toLowerCase() !== rhsStr.toLowerCase();
    }
    if (typeof lhs === 'number' && typeof rhs === 'number') {
      if (op === '<') return lhs < rhs;
      if (op === '<=') return lhs <= rhs;
      if (op === '>') return lhs > rhs;
      if (op === '>=') return lhs >= rhs;
    }
    return false;
  }

  return Boolean(evalExpression(expr, binding));
}

function matchChain(
  chain: PatternChain,
  dataset: GraphDataset,
  initialBindings: Binding[]
): Array<{ binding: Binding; matchedNodes: GraphNode[]; matchedEdges: GraphEdge[] }> {
  const results: Array<{ binding: Binding; matchedNodes: GraphNode[]; matchedEdges: GraphEdge[] }> = [];

  function findNextEdgeHops(
    currentNode: GraphNode,
    spec: EdgeSpec
  ): Array<{ nextNode: GraphNode; pathEdges: GraphEdge[]; pathNodes: GraphNode[] }> {
    const hops: Array<{ nextNode: GraphNode; pathEdges: GraphEdge[]; pathNodes: GraphNode[] }> = [];
    const nodeMap = new Map(dataset.nodes.map((n) => [n.id, n]));

    function dfs(
      nodeId: string,
      depth: number,
      visitedNodes: Set<string>,
      accEdges: GraphEdge[],
      accNodes: GraphNode[]
    ) {
      if (depth >= spec.minHops && depth <= spec.maxHops && accEdges.length > 0) {
        const endNode = nodeMap.get(nodeId)!;
        hops.push({ nextNode: endNode, pathEdges: accEdges, pathNodes: accNodes });
      }
      if (depth >= spec.maxHops) return;

      for (const edge of dataset.edges) {
        if (spec.types.length > 0 && !spec.types.includes(edge.type.toUpperCase())) {
          continue;
        }
        let neighborId: string | null = null;
        if (spec.direction === 'out' && edge.source === nodeId) neighborId = edge.target;
        else if (spec.direction === 'in' && edge.target === nodeId) neighborId = edge.source;
        else if (spec.direction === 'both') {
          if (edge.source === nodeId) neighborId = edge.target;
          else if (edge.target === nodeId) neighborId = edge.source;
        }

        if (!neighborId || visitedNodes.has(neighborId)) continue;
        const neighbor = nodeMap.get(neighborId);
        if (!neighbor) continue;

        const nextVisited = new Set(visitedNodes);
        nextVisited.add(neighborId);
        dfs(
          neighborId,
          depth + 1,
          nextVisited,
          [...accEdges, edge],
          [...accNodes, neighbor]
        );
      }
    }

    dfs(currentNode.id, 0, new Set([currentNode.id]), [], []);
    return hops;
  }

  for (const baseBinding of initialBindings) {
    const firstSpec = chain.nodes[0];
    if (!firstSpec) continue;

    const existingFirst = baseBinding[firstSpec.variable] as GraphNode | undefined;
    const candidates = existingFirst
      ? nodeMatchesSpec(existingFirst, firstSpec)
        ? [existingFirst]
        : []
      : dataset.nodes.filter((n) => nodeMatchesSpec(n, firstSpec));

    function extendStep(
      stepIdx: number,
      currentNode: GraphNode,
      curBinding: Binding,
      curNodes: GraphNode[],
      curEdges: GraphEdge[]
    ) {
      if (stepIdx >= chain.edges.length) {
        if (chain.pathVariable) {
          curBinding[chain.pathVariable] = { nodes: curNodes, edges: curEdges };
        }
        results.push({ binding: curBinding, matchedNodes: curNodes, matchedEdges: curEdges });
        return;
      }

      const edgeSpec = chain.edges[stepIdx];
      const nextNodeSpec = chain.nodes[stepIdx + 1];
      if (!nextNodeSpec) return;

      const paths = findNextEdgeHops(currentNode, edgeSpec);
      for (const hop of paths) {
        if (!nodeMatchesSpec(hop.nextNode, nextNodeSpec)) continue;
        const existingTarget = curBinding[nextNodeSpec.variable] as GraphNode | undefined;
        if (existingTarget && existingTarget.id !== hop.nextNode.id) continue;

        const nextBinding: Binding = { ...curBinding };
        nextBinding[nextNodeSpec.variable] = hop.nextNode;
        if (edgeSpec.variable) {
          nextBinding[edgeSpec.variable] =
            hop.pathEdges.length === 1 ? hop.pathEdges[0] : hop.pathEdges[hop.pathEdges.length - 1];
        }

        extendStep(
          stepIdx + 1,
          hop.nextNode,
          nextBinding,
          [...curNodes, ...hop.pathNodes],
          [...curEdges, ...hop.pathEdges]
        );
      }
    }

    for (const startNode of candidates) {
      const nextBinding: Binding = { ...baseBinding, [firstSpec.variable]: startNode };
      extendStep(0, startNode, nextBinding, [startNode], []);
    }
  }

  return results;
}

export function executeInMemoryCypher(
  dataset: GraphDataset,
  cypher: string,
  maxResults = 250
): InMemoryCypherResult {
  const normalized = cypher.replace(/\s+/g, ' ').trim();

  // Extract LIMIT
  let limit = maxResults;
  const limitMatch = normalized.match(/\bLIMIT\s+(\d+)\s*$/i);
  const withoutLimit = limitMatch
    ? normalized.slice(0, limitMatch.index).trim()
    : normalized;
  if (limitMatch) {
    limit = Math.min(maxResults, Math.max(1, Number.parseInt(limitMatch[1], 10)));
  }

  // Extract ORDER BY
  const orderMatch = withoutLimit.match(/\bORDER\s+BY\s+([\s\S]+)$/i);
  const withoutOrder = orderMatch
    ? withoutLimit.slice(0, orderMatch.index).trim()
    : withoutLimit;

  // Extract RETURN
  const returnMatch = withoutOrder.match(/\bRETURN\s+([\s\S]+)$/i);
  if (!returnMatch) {
    throw new Error('Query must include a RETURN clause.');
  }
  const returnClause = returnMatch[1].trim();
  const bodyBeforeReturn = withoutOrder.slice(0, returnMatch.index).trim();

  // Extract top-level MATCH/OPTIONAL MATCH + WHERE blocks
  const matchBlocks = bodyBeforeReturn.split(/\bOPTIONAL\s+MATCH\b|\bMATCH\b/i).filter((s) => s.trim());

  let states: Array<{ binding: Binding; nodes: GraphNode[]; edges: GraphEdge[] }> = [
    { binding: {}, nodes: [], edges: [] },
  ];
  let anonCounter = 0;

  for (const block of matchBlocks) {
    const whereIdx = block.search(/\bWHERE\b/i);
    const patternPart = whereIdx !== -1 ? block.slice(0, whereIdx).trim() : block.trim();
    const wherePart = whereIdx !== -1 ? block.slice(whereIdx + 5).trim() : '';

    const chains = splitTopLevel(patternPart, ',').map((p) => {
      const chain = parsePatternChain(p, anonCounter);
      anonCounter += chain.nodes.length + 1;
      return chain;
    });

    for (const chain of chains) {
      const nextStates: Array<{ binding: Binding; nodes: GraphNode[]; edges: GraphEdge[] }> = [];
      for (const st of states) {
        const matched = matchChain(chain, dataset, [st.binding]);
        for (const m of matched) {
          nextStates.push({
            binding: m.binding,
            nodes: [...st.nodes, ...m.matchedNodes],
            edges: [...st.edges, ...m.matchedEdges],
          });
        }
      }
      states = nextStates;
    }

    if (wherePart) {
      states = states.filter((st) => evalWhereClause(wherePart, st.binding));
    }
  }

  // Handle RETURN DISTINCT and projections
  const isDistinct = /^DISTINCT\s+/i.test(returnClause);
  const returnItemsRaw = splitTopLevel(returnClause.replace(/^DISTINCT\s+/i, ''), ',');

  const collectedNodes = new Map<string, GraphNode>();
  const collectedEdges = new Map<string, GraphEdge>();

  // Handle simple aggregate COUNT(...)
  const hasCount = returnItemsRaw.some((item) => /\bcount\(/i.test(item));
  if (hasCount) {
    const row: Record<string, unknown> = {};
    for (const item of returnItemsRaw) {
      const asMatch = item.match(/^([\s\S]+?)\s+AS\s+([A-Za-z_][A-Za-z0-9_]*)$/i);
      const expr = asMatch ? asMatch[1].trim() : item.trim();
      const alias = asMatch ? asMatch[2] : expr;
      if (/^count\(\s*\*\s*\)$/i.test(expr)) {
        row[alias] = states.length;
      } else {
        const innerMatch = expr.match(/^count\(\s*(?:DISTINCT\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*\)$/i);
        if (innerMatch) {
          const isCountDistinct = /\bDISTINCT\b/i.test(expr);
          const vals = states.map((s) => s.binding[innerMatch[1]]).filter(Boolean);
          row[alias] = isCountDistinct
            ? new Set(vals.map((v) => ('id' in (v as GraphNode) ? (v as GraphNode).id : JSON.stringify(v)))).size
            : vals.length;
        }
      }
    }
    for (const st of states.slice(0, limit)) {
      for (const n of st.nodes) collectedNodes.set(n.id, n);
      for (const e of st.edges) collectedEdges.set(e.id, e);
    }
    return {
      nodes: Array.from(collectedNodes.values()),
      edges: Array.from(collectedEdges.values()),
      rows: [row],
    };
  }

  const rows: Array<Record<string, unknown>> = [];
  const seenRowKeys = new Set<string>();

  for (const st of states) {
    const row: Record<string, unknown> = {};
    const expandAll = returnItemsRaw.length === 1 && returnItemsRaw[0].trim() === '*';

    if (expandAll) {
      for (const [k, v] of Object.entries(st.binding)) {
        if (!k.startsWith('_anon_') && v) {
          row[k] = 'name' in (v as GraphNode) ? (v as GraphNode).name : v;
        }
      }
    } else {
      for (const item of returnItemsRaw) {
        const asMatch = item.match(/^([\s\S]+?)\s+AS\s+([A-Za-z_][A-Za-z0-9_]*)$/i);
        const expr = asMatch ? asMatch[1].trim() : item.trim();
        const alias = asMatch ? asMatch[2] : expr;
        const val = evalExpression(expr, st.binding);
        if (val && typeof val === 'object' && 'nodes' in (val as Record<string, unknown>)) {
          const pathVal = val as { nodes: GraphNode[]; edges: GraphEdge[] };
          for (const pn of pathVal.nodes) collectedNodes.set(pn.id, pn);
          for (const pe of pathVal.edges) collectedEdges.set(pe.id, pe);
          row[alias] = pathVal.nodes.map((n) => n.name).join(' -> ');
        } else if (val && typeof val === 'object' && 'id' in (val as Record<string, unknown>)) {
          if ('source' in (val as Record<string, unknown>)) {
            const edgeVal = val as GraphEdge;
            collectedEdges.set(edgeVal.id, edgeVal);
            row[alias] = edgeVal.type;
          } else {
            const nodeVal = val as GraphNode;
            collectedNodes.set(nodeVal.id, nodeVal);
            row[alias] = `${nodeVal.name} (${nodeVal.type})`;
          }
        } else {
          row[alias] = val ?? null;
        }
      }
    }

    const rowKey = JSON.stringify(row);
    if (isDistinct) {
      if (seenRowKeys.has(rowKey)) continue;
      seenRowKeys.add(rowKey);
    }

    // Always include matched subgraph nodes and edges up to limit
    for (const n of st.nodes) collectedNodes.set(n.id, n);
    for (const e of st.edges) collectedEdges.set(e.id, e);
    rows.push(row);
    if (rows.length >= limit) break;
  }

  // Also ensure any edges connecting returned nodes are visible when path edges were collected
  return {
    nodes: Array.from(collectedNodes.values()).slice(0, maxResults),
    edges: Array.from(collectedEdges.values()).slice(0, maxResults * 2),
    rows,
  };
}
