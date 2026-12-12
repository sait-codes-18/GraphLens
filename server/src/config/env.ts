import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: '../.env' });
dotenv.config();

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  SESSION_SECRET: z.string().min(8).default('graphlens-dev-session-secret-change-in-prod'),
  ANTHROPIC_API_KEY: z.string().optional().default(''),
  ANTHROPIC_MODEL: z.string().default('claude-sonnet-4-5'),
  NEO4J_URI: z.string().optional().default(''),
  NEO4J_DATABASE: z.string().default('neo4j'),
  NEO4J_USERNAME: z.string().optional().default(''),
  NEO4J_PASSWORD: z.string().optional().default(''),
  QUERY_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(8000),
  MAX_QUERY_RESULTS: z.coerce.number().int().min(10).max(1000).default(250),
  DEFAULT_IMPACT_DEPTH: z.coerce.number().int().min(1).max(6).default(4),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Environment validation failed');
}

export const env = {
  ...parsed.data,
  anthropicConfigured: Boolean(parsed.data.ANTHROPIC_API_KEY && parsed.data.ANTHROPIC_API_KEY.trim().length > 0),
};
