import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type {
  ActivityItem,
  DataSourceType,
  GraphDataset,
  QueryHistoryEntry,
} from '../../../shared/types.js';
import { env } from '../config/env.js';
import { DEMO_DATASET } from '../data/demoDataset.js';
import type { Neo4jConnectionConfig } from '../services/neo4jService.js';

export const SESSION_COOKIE_NAME = 'graphlens_sid';

export interface SessionState {
  id: string;
  activeSource: DataSourceType;
  dataset: GraphDataset;
  neo4jConfig?: Neo4jConnectionConfig & {
    connected: boolean;
    serverVersion?: string;
    lastTestedAt?: string;
    error?: string;
  };
  queryHistory: QueryHistoryEntry[];
  activity: ActivityItem[];
  settings: {
    defaultImpactDepth: number;
    maxQueryResults: number;
    queryTimeoutMs: number;
  };
  createdAt: number;
  lastAccessedAt: number;
}

const sessions = new Map<string, SessionState>();

function cloneDemoDataset(): GraphDataset {
  return {
    name: DEMO_DATASET.name,
    description: DEMO_DATASET.description,
    nodes: DEMO_DATASET.nodes.map((n) => ({ ...n })),
    edges: DEMO_DATASET.edges.map((e) => ({ ...e })),
  };
}

function createInitialSession(id: string): SessionState {
  const hasDefaultNeo4j = Boolean(env.NEO4J_URI && env.NEO4J_USERNAME && env.NEO4J_PASSWORD);
  return {
    id,
    activeSource: 'demo',
    dataset: cloneDemoDataset(),
    neo4jConfig: hasDefaultNeo4j
      ? {
          uri: env.NEO4J_URI,
          database: env.NEO4J_DATABASE,
          username: env.NEO4J_USERNAME,
          password: env.NEO4J_PASSWORD,
          connected: false,
        }
      : undefined,
    queryHistory: [],
    activity: [
      {
        id: crypto.randomUUID(),
        kind: 'import',
        title: 'Demo banking knowledge graph loaded',
        detail: `${DEMO_DATASET.nodes.length} components and ${DEMO_DATASET.edges.length} relationships ready for exploration.`,
        timestamp: new Date().toISOString(),
        status: 'success',
      },
    ],
    settings: {
      defaultImpactDepth: env.DEFAULT_IMPACT_DEPTH,
      maxQueryResults: env.MAX_QUERY_RESULTS,
      queryTimeoutMs: env.QUERY_TIMEOUT_MS,
    },
    createdAt: Date.now(),
    lastAccessedAt: Date.now(),
  };
}

function signSessionId(id: string): string {
  const hmac = crypto
    .createHmac('sha256', env.SESSION_SECRET)
    .update(id)
    .digest('base64url');
  return `${id}.${hmac}`;
}

function verifySignedSessionCookie(token: unknown): string | null {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const idx = token.lastIndexOf('.');
  const id = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  if (!id || !sig) return null;

  const expected = crypto
    .createHmac('sha256', env.SESSION_SECRET)
    .update(id)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return id;
}

export function appendActivity(
  session: SessionState,
  item: Omit<ActivityItem, 'id' | 'timestamp'>
) {
  session.activity.unshift({
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    ...item,
  });
  if (session.activity.length > 40) {
    session.activity.length = 40;
  }
}

export function resetSessionToDemo(session: SessionState) {
  session.activeSource = 'demo';
  session.dataset = cloneDemoDataset();
  appendActivity(session, {
    kind: 'import',
    title: 'Switched back to Demo Banking Dataset',
    detail: `Loaded ${session.dataset.nodes.length} components and ${session.dataset.edges.length} relationships.`,
    status: 'success',
  });
}

export function getSession(req: Request): SessionState {
  return (req as unknown as { graphSession: SessionState }).graphSession;
}

export function sessionMiddleware(req: Request, res: Response, next: NextFunction) {
  const rawCookie = req.cookies?.[SESSION_COOKIE_NAME];
  let sessionId = verifySignedSessionCookie(rawCookie);

  if (!sessionId || !sessions.has(sessionId)) {
    sessionId = crypto.randomUUID();
    const fresh = createInitialSession(sessionId);
    sessions.set(sessionId, fresh);

    res.cookie(SESSION_COOKIE_NAME, signSessionId(sessionId), {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      maxAge: 1000 * 60 * 60 * 24 * 7,
      path: '/',
    });
  }

  const session = sessions.get(sessionId)!;
  session.lastAccessedAt = Date.now();
  (req as unknown as { graphSession: SessionState }).graphSession = session;
  next();
}
