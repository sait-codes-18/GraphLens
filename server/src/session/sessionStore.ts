import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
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
const STATE_COOKIE_NAME = 'graphlens_state';
const DATA_COOKIE_NAME = 'graphlens_data';
const MAX_COOKIE_VALUE_LEN = 3600;
const TMP_SESSION_DIR = path.join(os.tmpdir(), 'graphlens-sessions');

const ENC_KEY = crypto.createHash('sha256').update(env.SESSION_SECRET).digest();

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

interface SealedSessionMeta {
  activeSource: DataSourceType;
  settings: SessionState['settings'];
  neo4jConfig?: SessionState['neo4jConfig'];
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

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 24 * 7,
    path: '/',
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

function sealPayload(payload: unknown): string {
  const compressed = zlib.deflateRawSync(Buffer.from(JSON.stringify(payload), 'utf8'));
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', ENC_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function unsealPayload<T>(token: unknown): T | null {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const iv = Buffer.from(parts[0], 'base64url');
    const tag = Buffer.from(parts[1], 'base64url');
    const encrypted = Buffer.from(parts[2], 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', ENC_KEY, iv);
    decipher.setAuthTag(tag);
    const compressed = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    const json = zlib.inflateRawSync(compressed).toString('utf8');
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

function getTmpSessionPath(id: string): string {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(TMP_SESSION_DIR, `${safeId}.json`);
}

function writeTmpSession(session: SessionState): void {
  try {
    fs.mkdirSync(TMP_SESSION_DIR, { recursive: true });
    fs.writeFileSync(getTmpSessionPath(session.id), JSON.stringify(session), 'utf8');
  } catch {
    // Ignore read-only / tmp errors cleanly
  }
}

function readTmpSession(id: string): SessionState | null {
  try {
    const file = getTmpSessionPath(id);
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file, 'utf8');
    const parsed = JSON.parse(raw) as SessionState;
    if (parsed && parsed.id === id && parsed.dataset?.nodes && parsed.dataset?.edges) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function persistSessionState(session: SessionState, res: Response): void {
  const opts = cookieOptions();
  const meta: SealedSessionMeta = {
    activeSource: session.activeSource,
    settings: session.settings,
    neo4jConfig: session.neo4jConfig,
  };

  const sealedMeta = sealPayload(meta);
  if (sealedMeta.length <= MAX_COOKIE_VALUE_LEN) {
    res.cookie(STATE_COOKIE_NAME, sealedMeta, opts);
  }

  if (session.activeSource === 'json') {
    const sealedData = sealPayload(session.dataset);
    if (sealedData.length <= MAX_COOKIE_VALUE_LEN) {
      res.cookie(DATA_COOKIE_NAME, sealedData, opts);
    } else {
      res.clearCookie(DATA_COOKIE_NAME, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: env.NODE_ENV === 'production',
      });
    }
  } else {
    res.clearCookie(DATA_COOKIE_NAME, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
    });
  }

  writeTmpSession(session);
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

  if (!sessionId) {
    sessionId = crypto.randomUUID();
    res.cookie(SESSION_COOKIE_NAME, signSessionId(sessionId), cookieOptions());
  }

  let session = sessions.get(sessionId);

  if (!session) {
    session = readTmpSession(sessionId) ?? createInitialSession(sessionId);

    const sealedMeta = unsealPayload<SealedSessionMeta>(req.cookies?.[STATE_COOKIE_NAME]);
    if (sealedMeta) {
      if (sealedMeta.settings) session.settings = sealedMeta.settings;
      if (sealedMeta.neo4jConfig) session.neo4jConfig = sealedMeta.neo4jConfig;
      if (sealedMeta.activeSource === 'neo4j' && sealedMeta.neo4jConfig) {
        session.activeSource = 'neo4j';
      }
    }

    const sealedData = unsealPayload<GraphDataset>(req.cookies?.[DATA_COOKIE_NAME]);
    if (
      sealedData &&
      Array.isArray(sealedData.nodes) &&
      Array.isArray(sealedData.edges) &&
      (!sealedMeta || sealedMeta.activeSource === 'json')
    ) {
      session.activeSource = 'json';
      session.dataset = sealedData;
    }

    sessions.set(sessionId, session);
  }

  session.lastAccessedAt = Date.now();
  (req as unknown as { graphSession: SessionState }).graphSession = session;
  next();
}
