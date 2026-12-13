import crypto from 'node:crypto';
import express from 'express';
import multer from 'multer';
import { z } from 'zod';
import type {
  DataSourceStatus,
  GraphDataset,
  ImpactAnalysisResult,
  NaturalLanguageQueryResult,
} from '../../../shared/types.js';
import { env } from '../config/env.js';
import {
  generateCypherFromQuestion,
  generateImpactExplanation,
  generateQueryResultExplanation,
} from '../services/claudeService.js';
import { validateReadOnlyCypher } from '../services/cypherSecurity.js';
import { analyzeImpact } from '../services/impactEngine.js';
import { executeInMemoryCypher } from '../services/inMemoryCypherEngine.js';
import { validateAndNormalizeJsonDataset } from '../services/jsonImportService.js';
import {
  executeNeo4jReadOnlyCypher,
  fetchNeo4jImpactAnalysis,
  fetchNeo4jInspectorDetails,
  fetchNeo4jNodeNeighbors,
  fetchNeo4jSnapshot,
  readNeo4jSchema,
  testNeo4jConnection,
} from '../services/neo4jService.js';
import {
  buildDashboardSummary,
  buildSchemaSummary,
  getNodeInspectorDetails,
  getNodeNeighbors,
} from '../services/schemaService.js';
import {
  appendActivity,
  getSession,
  persistSessionState,
  resetSessionToDemo,
  type SessionState,
} from '../session/sessionStore.js';

const router = express.Router();

function safeDecodeParam(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

router.use((req, res, next) => {
  const session = getSession(req);
  if (session) {
    res.setHeader('X-GraphLens-Active-Source', session.activeSource);
  }
  next();
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const ImpactRequestSchema = z.object({
  nodeId: z.string().min(1, 'nodeId is required'),
  maxDepth: z.coerce.number().int().min(1).max(6).optional(),
  includeExplanation: z.boolean().optional().default(true),
});

const NLQuerySchema = z.object({
  question: z.string().trim().min(2, 'Please enter a question').max(600),
  contextNodeId: z.string().optional(),
});

const RawCypherSchema = z.object({
  cypher: z.string().trim().min(6, 'Please enter a Cypher query').max(2000),
});

const Neo4jCredentialsSchema = z.object({
  uri: z
    .string()
    .trim()
    .min(5)
    .refine(
      (v) =>
        v.startsWith('bolt://') ||
        v.startsWith('bolt+s://') ||
        v.startsWith('bolt+ssc://') ||
        v.startsWith('neo4j://') ||
        v.startsWith('neo4j+s://') ||
        v.startsWith('neo4j+ssc://'),
      'URI must start with bolt://, neo4j://, bolt+s://, or neo4j+s://'
    ),
  database: z.string().trim().min(1).default('neo4j'),
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

const SettingsPatchSchema = z.object({
  defaultImpactDepth: z.coerce.number().int().min(1).max(6).optional(),
  maxQueryResults: z.coerce.number().int().min(20).max(500).optional(),
  queryTimeoutMs: z.coerce.number().int().min(1000).max(30000).optional(),
});

async function getActiveDataset(session: SessionState): Promise<GraphDataset> {
  if (session.activeSource === 'neo4j') {
    if (!session.neo4jConfig) {
      throw new Error('Neo4j is selected as active source, but no connection is configured.');
    }
    return fetchNeo4jSnapshot(session.neo4jConfig, session.settings.maxQueryResults);
  }
  return session.dataset;
}

function getCapabilities(session: SessionState) {
  return {
    anthropicConfigured: env.anthropicConfigured,
    anthropicModel: env.ANTHROPIC_MODEL,
    neo4jConnected: Boolean(session.neo4jConfig?.connected),
  };
}

router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'GraphLens API',
    timestamp: new Date().toISOString(),
  });
});

router.get('/dashboard', async (req, res) => {
  const session = getSession(req);
  const dataset = await getActiveDataset(session);
  const summary = buildDashboardSummary(
    dataset,
    session.activeSource,
    session.activity,
    getCapabilities(session)
  );
  res.json(summary);
});

router.get('/graph', async (req, res) => {
  const session = getSession(req);
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const typeFilter = typeof req.query.type === 'string' ? req.query.type.trim() : '';

  const dataset = await getActiveDataset(session);
  const schema =
    session.activeSource === 'neo4j' && session.neo4jConfig
      ? await readNeo4jSchema(session.neo4jConfig)
      : buildSchemaSummary(dataset, session.activeSource);

  let nodes = dataset.nodes;
  if (typeFilter && typeFilter !== 'All') {
    nodes = nodes.filter((n) => n.type.toLowerCase() === typeFilter.toLowerCase());
  }
  if (search) {
    nodes = nodes.filter(
      (n) =>
        n.name.toLowerCase().includes(search) ||
        n.description.toLowerCase().includes(search) ||
        n.type.toLowerCase().includes(search) ||
        (n.domain ?? '').toLowerCase().includes(search)
    );
  }

  const allowedIds = new Set(nodes.map((n) => n.id));
  const edges = dataset.edges.filter(
    (e) => allowedIds.has(e.source) && allowedIds.has(e.target)
  );

  res.json({
    sourceType: session.activeSource,
    sourceName: dataset.name,
    description: dataset.description,
    nodes,
    edges,
    totalNodes: dataset.nodes.length,
    totalEdges: dataset.edges.length,
    schema,
  });
});

router.get('/graph/node/:id', async (req, res) => {
  const session = getSession(req);
  const nodeId = safeDecodeParam(req.params.id);

  if (session.activeSource === 'neo4j' && session.neo4jConfig) {
    const details = await fetchNeo4jInspectorDetails(
      session.neo4jConfig,
      nodeId,
      session.settings.defaultImpactDepth
    );
    res.json(details);
    return;
  }

  const details = getNodeInspectorDetails(
    session.dataset,
    nodeId,
    session.settings.defaultImpactDepth
  );
  res.json(details);
});

router.get('/graph/node/:id/neighbors', async (req, res) => {
  const session = getSession(req);
  const nodeId = safeDecodeParam(req.params.id);

  if (session.activeSource === 'neo4j' && session.neo4jConfig) {
    const neighbors = await fetchNeo4jNodeNeighbors(session.neo4jConfig, nodeId);
    res.json(neighbors);
    return;
  }

  const neighbors = getNodeNeighbors(session.dataset, nodeId);
  res.json(neighbors);
});

router.post('/impact', async (req, res) => {
  const session = getSession(req);
  const parsed = ImpactRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid impact request' });
    return;
  }

  const { nodeId, includeExplanation } = parsed.data;
  const depth = parsed.data.maxDepth ?? session.settings.defaultImpactDepth;

  let result: ImpactAnalysisResult;
  if (session.activeSource === 'neo4j' && session.neo4jConfig) {
    result = await fetchNeo4jImpactAnalysis(session.neo4jConfig, nodeId, depth);
  } else {
    result = analyzeImpact(session.dataset, nodeId, depth);
  }

  if (includeExplanation) {
    result.explanation = await generateImpactExplanation(result);
  }

  appendActivity(session, {
    kind: 'impact',
    title: `Impact analysis: ${result.target.name}`,
    detail: `${result.riskLevel} risk (score ${result.riskScore}) — ${result.totalImpacted} impacted, ${result.totalReliedOn} relied-on within ${depth} hops.`,
    status: result.riskLevel === 'High' ? 'warning' : 'success',
  });

  res.json(result);
});

router.post('/query/nl', async (req, res) => {
  const session = getSession(req);
  const parsed = NLQuerySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid question' });
    return;
  }

  const { question, contextNodeId } = parsed.data;
  const startedAt = Date.now();
  const maxResults = session.settings.maxQueryResults;

  let resolvedQuestion = question;
  if (
    contextNodeId &&
    /\b(this\s+(field|table|program|application|component|rule)|selected\s+(node|component))\b/i.test(
      question
    )
  ) {
    const ctxNode = session.dataset.nodes.find((n) => n.id === contextNodeId);
    if (ctxNode) {
      resolvedQuestion = question.replace(
        /\b(this\s+(field|table|program|application|component|rule)|selected\s+(node|component))\b/gi,
        ctxNode.name
      );
    }
  }

  const schema =
    session.activeSource === 'neo4j' && session.neo4jConfig
      ? await readNeo4jSchema(session.neo4jConfig)
      : buildSchemaSummary(session.dataset, session.activeSource);

  const generated = await generateCypherFromQuestion(resolvedQuestion, schema, maxResults);
  const validation = validateReadOnlyCypher(generated.cypher, maxResults);

  if (!validation.valid) {
    const errMsg = validation.error ?? 'Generated query failed read-only safety validation.';
    session.queryHistory.unshift({
      id: crypto.randomUUID(),
      question,
      cypher: generated.cypher,
      aiProvider: generated.aiProvider,
      nodeCount: 0,
      edgeCount: 0,
      executionTimeMs: Date.now() - startedAt,
      explanation: errMsg,
      sourceType: session.activeSource,
      sourceName: schema.sourceName,
      createdAt: new Date().toISOString(),
      status: 'error',
      errorMessage: errMsg,
    });
    appendActivity(session, {
      kind: 'query',
      title: `Blocked unsafe query for "${question}"`,
      detail: errMsg,
      status: 'error',
    });
    res.status(400).json({ error: errMsg, cypher: generated.cypher });
    return;
  }

  try {
    const execResult =
      session.activeSource === 'neo4j' && session.neo4jConfig
        ? await executeNeo4jReadOnlyCypher(
            session.neo4jConfig,
            validation.sanitizedCypher,
            session.settings.queryTimeoutMs,
            maxResults
          )
        : executeInMemoryCypher(session.dataset, validation.sanitizedCypher, maxResults);

    const matchedNames = execResult.nodes.map((n) => n.name);
    const { explanation } = await generateQueryResultExplanation(
      question,
      validation.sanitizedCypher,
      matchedNames,
      execResult.edges.length
    );

    const executionTimeMs = Date.now() - startedAt;
    const createdAt = new Date().toISOString();
    const id = crypto.randomUUID();

    const payload: NaturalLanguageQueryResult = {
      id,
      question,
      cypher: validation.sanitizedCypher,
      aiProvider: generated.aiProvider,
      aiNotice: generated.aiNotice,
      validation: {
        valid: true,
        readOnly: true,
        enforcedLimit: validation.enforcedLimit,
      },
      nodes: execResult.nodes,
      edges: execResult.edges,
      rows: execResult.rows,
      explanation,
      executionTimeMs,
      createdAt,
    };

    session.queryHistory.unshift({
      id,
      question,
      cypher: validation.sanitizedCypher,
      aiProvider: generated.aiProvider,
      nodeCount: execResult.nodes.length,
      edgeCount: execResult.edges.length,
      executionTimeMs,
      explanation,
      sourceType: session.activeSource,
      sourceName: schema.sourceName,
      createdAt,
      status: 'success',
    });
    if (session.queryHistory.length > 50) session.queryHistory.length = 50;

    appendActivity(session, {
      kind: 'query',
      title: `NL query: "${question}"`,
      detail: `Returned ${execResult.nodes.length} components and ${execResult.edges.length} relationships in ${executionTimeMs} ms.`,
      status: 'success',
    });

    res.json(payload);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Query execution failed';
    session.queryHistory.unshift({
      id: crypto.randomUUID(),
      question,
      cypher: validation.sanitizedCypher,
      aiProvider: generated.aiProvider,
      nodeCount: 0,
      edgeCount: 0,
      executionTimeMs: Date.now() - startedAt,
      explanation: msg,
      sourceType: session.activeSource,
      sourceName: schema.sourceName,
      createdAt: new Date().toISOString(),
      status: 'error',
      errorMessage: msg,
    });
    res.status(400).json({ error: msg, cypher: validation.sanitizedCypher });
  }
});

router.post('/query/cypher', async (req, res) => {
  const session = getSession(req);
  const parsed = RawCypherSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid Cypher query' });
    return;
  }

  const maxResults = session.settings.maxQueryResults;
  const validation = validateReadOnlyCypher(parsed.data.cypher, maxResults);
  if (!validation.valid) {
    res.status(403).json({ error: validation.error ?? 'Read-only policy violation' });
    return;
  }

  const startedAt = Date.now();
  const execResult =
    session.activeSource === 'neo4j' && session.neo4jConfig
      ? await executeNeo4jReadOnlyCypher(
          session.neo4jConfig,
          validation.sanitizedCypher,
          session.settings.queryTimeoutMs,
          maxResults
        )
      : executeInMemoryCypher(session.dataset, validation.sanitizedCypher, maxResults);

  res.json({
    cypher: validation.sanitizedCypher,
    validation: {
      valid: true,
      readOnly: true,
      enforcedLimit: validation.enforcedLimit,
    },
    nodes: execResult.nodes,
    edges: execResult.edges,
    rows: execResult.rows,
    executionTimeMs: Date.now() - startedAt,
  });
});

router.get('/query/history', (req, res) => {
  const session = getSession(req);
  res.json({ entries: session.queryHistory });
});

router.delete('/query/history', (req, res) => {
  const session = getSession(req);
  session.queryHistory = [];
  res.json({ ok: true });
});

router.get('/sources/status', async (req, res) => {
  const session = getSession(req);
  let nodeCount = session.dataset.nodes.length;
  let edgeCount = session.dataset.edges.length;
  let sourceName = session.dataset.name;

  if (session.activeSource === 'neo4j' && session.neo4jConfig) {
    try {
      const snap = await fetchNeo4jSnapshot(session.neo4jConfig, session.settings.maxQueryResults);
      nodeCount = snap.nodes.length;
      edgeCount = snap.edges.length;
      sourceName = snap.name;
    } catch (err) {
      session.neo4jConfig.error = err instanceof Error ? err.message : 'Neo4j connection error';
    }
  }

  const status: DataSourceStatus = {
    activeSource: session.activeSource,
    sourceName,
    nodeCount,
    edgeCount,
    neo4j: {
      configured: Boolean(session.neo4jConfig),
      connected: Boolean(session.neo4jConfig?.connected),
      uri: session.neo4jConfig?.uri,
      database: session.neo4jConfig?.database,
      username: session.neo4jConfig?.username,
      lastTestedAt: session.neo4jConfig?.lastTestedAt,
      serverVersion: session.neo4jConfig?.serverVersion,
      error: session.neo4jConfig?.error,
    },
    ai: {
      anthropicConfigured: env.anthropicConfigured,
      model: env.ANTHROPIC_MODEL,
    },
    settings: session.settings,
  };

  res.json(status);
});

router.post('/sources/demo', (req, res) => {
  const session = getSession(req);
  resetSessionToDemo(session);
  persistSessionState(session, res);
  res.setHeader('X-GraphLens-Active-Source', session.activeSource);
  res.json({
    ok: true,
    activeSource: session.activeSource,
    sourceName: session.dataset.name,
    nodeCount: session.dataset.nodes.length,
    edgeCount: session.dataset.edges.length,
  });
});

router.post('/sources/upload', upload.single('file'), (req, res) => {
  const session = getSession(req);

  let rawJson: unknown;
  let fallbackName = 'Uploaded JSON Knowledge Graph';

  if (req.file) {
    fallbackName = req.file.originalname.replace(/\.json$/i, '') || fallbackName;
    try {
      rawJson = JSON.parse(req.file.buffer.toString('utf8'));
    } catch {
      res.status(400).json({ error: 'Uploaded file is not valid JSON syntax.' });
      return;
    }
  } else if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
    rawJson = req.body.dataset ?? req.body;
  } else {
    res.status(400).json({ error: 'Provide a JSON file under field "file" or a JSON dataset body.' });
    return;
  }

  try {
    const normalized = validateAndNormalizeJsonDataset(rawJson, fallbackName);
    session.dataset = normalized;
    session.activeSource = 'json';
    persistSessionState(session, res);
    res.setHeader('X-GraphLens-Active-Source', session.activeSource);

    const schema = buildSchemaSummary(normalized, 'json');
    appendActivity(session, {
      kind: 'import',
      title: `Imported JSON dataset: ${normalized.name}`,
      detail: `Normalized ${normalized.nodes.length} components and ${normalized.edges.length} relationships.`,
      status: 'success',
    });

    res.json({
      ok: true,
      activeSource: 'json',
      sourceName: normalized.name,
      nodeCount: normalized.nodes.length,
      edgeCount: normalized.edges.length,
      schema,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON dataset';
    appendActivity(session, {
      kind: 'import',
      title: 'JSON dataset import failed',
      detail: msg,
      status: 'error',
    });
    res.status(400).json({ error: msg });
  }
});

router.post('/sources/neo4j/test', async (req, res) => {
  const parsed = Neo4jCredentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid Neo4j settings' });
    return;
  }

  try {
    const result = await testNeo4jConnection(parsed.data);
    res.json({
      connected: result.connected,
      serverVersion: result.serverVersion,
      testedAt: new Date().toISOString(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to connect to Neo4j';
    res.status(400).json({ connected: false, error: msg });
  }
});

router.post('/sources/neo4j/connect', async (req, res) => {
  const session = getSession(req);
  const parsed = Neo4jCredentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid Neo4j credentials' });
    return;
  }

  try {
    const testResult = await testNeo4jConnection(parsed.data);
    const schema = await readNeo4jSchema(parsed.data);
    const snapshot = await fetchNeo4jSnapshot(parsed.data, session.settings.maxQueryResults);

    session.neo4jConfig = {
      ...parsed.data,
      connected: true,
      serverVersion: testResult.serverVersion,
      lastTestedAt: new Date().toISOString(),
      error: undefined,
    };
    session.activeSource = 'neo4j';
    persistSessionState(session, res);
    res.setHeader('X-GraphLens-Active-Source', session.activeSource);

    appendActivity(session, {
      kind: 'connection',
      title: `Connected to Neo4j (${parsed.data.database})`,
      detail: `Discovered ${schema.nodeLabels.length} labels and ${schema.relationshipTypes.length} relationship types.`,
      status: 'success',
    });

    res.json({
      ok: true,
      activeSource: 'neo4j',
      sourceName: snapshot.name,
      nodeCount: snapshot.nodes.length,
      edgeCount: snapshot.edges.length,
      serverVersion: testResult.serverVersion,
      schema,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Neo4j connection failed';
    appendActivity(session, {
      kind: 'connection',
      title: 'Neo4j connection failed',
      detail: msg,
      status: 'error',
    });
    res.status(400).json({ error: msg });
  }
});

router.patch('/settings', (req, res) => {
  const session = getSession(req);
  const parsed = SettingsPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid settings' });
    return;
  }

  session.settings = {
    ...session.settings,
    ...parsed.data,
  };
  persistSessionState(session, res);

  res.json({ ok: true, settings: session.settings });
});

export default router;
