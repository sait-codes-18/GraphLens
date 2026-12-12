import Anthropic from '@anthropic-ai/sdk';
import type {
  GraphSchemaSummary,
  ImpactAnalysisResult,
  ImpactExplanation,
} from '../../../shared/types.js';
import { env } from '../config/env.js';

let anthropicClient: Anthropic | null = null;

function getClient(): Anthropic | null {
  if (!env.anthropicConfigured) return null;
  if (!anthropicClient) {
    anthropicClient = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  }
  return anthropicClient;
}

function extractTextContent(response: Anthropic.Message): string {
  return response.content
    .filter((block): block is Anthropic.TextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim();
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
  }
  return null;
}

/**
 * Generates a read-only Cypher query from a plain-English question using ONLY
 * the dynamic graph schema summary (never sending source code or secrets).
 * Falls back cleanly to a deterministic schema-aware translator if ANTHROPIC_API_KEY
 * is not configured.
 */
export async function generateCypherFromQuestion(
  question: string,
  schema: GraphSchemaSummary,
  maxResults = 150
): Promise<{
  cypher: string;
  aiProvider: 'anthropic' | 'deterministic';
  aiNotice?: string;
}> {
  const client = getClient();

  if (client) {
    const schemaPrompt = {
      sourceName: schema.sourceName,
      nodeLabels: schema.nodeLabels.map((l) => ({
        label: l.label,
        count: l.count,
        properties: l.properties.slice(0, 12),
      })),
      relationshipTypes: schema.relationshipTypes.map((r) => ({
        type: r.type,
        fromLabels: r.fromLabels,
        toLabels: r.toLabels,
      })),
      sampleNodeNames: schema.sampleNodeNames.slice(0, 30),
    };

    try {
      const response = await client.messages.create({
        model: env.ANTHROPIC_MODEL,
        max_tokens: 512,
        system:
          'You are GraphLens Cypher Architect. Convert natural-language legacy system architecture questions into a single READ-ONLY Neo4j Cypher query using ONLY the provided schema labels, relationship types, and property names. NEVER output CREATE, MERGE, DELETE, DETACH, SET, REMOVE, DROP, CALL, LOAD CSV, or multiple statements. Always include a MATCH clause, RETURN the matched nodes and relationships (e.g., RETURN a, r, b) so the graph explorer can visualize them, and end with LIMIT <= ' +
          maxResults +
          '. Respond strictly as JSON: {"cypher": "..."}.',
        messages: [
          {
            role: 'user',
            content: `Graph schema metadata:\n${JSON.stringify(schemaPrompt, null, 2)}\n\nQuestion: ${question}`,
          },
        ],
      });

      const text = extractTextContent(response);
      const parsed = extractJsonObject(text);
      if (parsed && typeof parsed.cypher === 'string' && parsed.cypher.trim()) {
        return {
          cypher: parsed.cypher.trim(),
          aiProvider: 'anthropic',
        };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown Claude API error';
      const fallback = buildDeterministicCypher(question, schema, maxResults);
      return {
        cypher: fallback,
        aiProvider: 'deterministic',
        aiNotice: `Claude API unavailable (${msg}); used schema-aware deterministic Cypher translation.`,
      };
    }
  }

  return {
    cypher: buildDeterministicCypher(question, schema, maxResults),
    aiProvider: 'deterministic',
    aiNotice:
      'ANTHROPIC_API_KEY is not configured in server environment; using schema-aware deterministic NL-to-Cypher translation.',
  };
}

function escapeCypherLiteral(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function findMentionedEntityName(question: string, schema: GraphSchemaSummary): string | null {
  const lowerQ = question.toLowerCase();
  // Match longest exact/partial known entity name first
  const sortedNames = [...schema.sampleNodeNames].sort((a, b) => b.length - a.length);
  for (const name of sortedNames) {
    if (lowerQ.includes(name.toLowerCase())) {
      return name;
    }
  }
  // Match dotted identifier pattern like ACCOUNT.BALANCE or CUSTOMER.DATA
  const dotted = question.match(/\b([A-Za-z0-9_]+\.[A-Za-z0-9_]+)\b/);
  if (dotted) return dotted[1];

  // Match uppercase module/code token like ACCTBAL01, PAYPROC02
  const codeToken = question.match(/\b([A-Z][A-Z0-9_]{3,})\b/);
  if (codeToken) return codeToken[1];

  return null;
}

function detectTargetLabel(question: string, schema: GraphSchemaSummary): string | null {
  const lower = question.toLowerCase();
  const labelMap: Array<[RegExp, string]> = [
    [/\bapplications?\b|\bapps?\b/, 'Application'],
    [/\bprograms?\b|\bmodules?\b|\bjobs?\b|\bservices?\b/, 'Program'],
    [/\btables?\b|\bentities\b/, 'Table'],
    [/\bfields?\b|\bcolumns?\b/, 'Field'],
    [/\bbusiness\s*rules?\b|\brules?\b/, 'BusinessRule'],
  ];

  for (const [pattern, target] of labelMap) {
    if (pattern.test(lower)) {
      const exists = schema.nodeLabels.find(
        (l) => l.label.toLowerCase() === target.toLowerCase()
      );
      if (exists) return exists.label;
    }
  }
  return null;
}

function buildDeterministicCypher(
  question: string,
  schema: GraphSchemaSummary,
  maxResults: number
): string {
  const lower = question.toLowerCase();
  const entity = findMentionedEntityName(question, schema);
  const limit = Math.min(100, maxResults);

  // Specific multi-hop questions when user mentions "payment application" or "<domain> application"
  const appDomainMatch = lower.match(/\b(payment|core|card|lending|loan|compliance|aml|channel|digital)\b/);

  if (/\btables?\b/.test(lower) && /\bapplication\b/.test(lower) && appDomainMatch) {
    const keyword = escapeCypherLiteral(appDomainMatch[1]);
    return `MATCH (a:Application)-[r:CONTAINS|USES|READS|WRITES*1..2]->(t:Table) WHERE toLower(a.name) CONTAINS '${keyword}' RETURN a, t LIMIT ${limit}`;
  }

  const requestedLabel = detectTargetLabel(question, schema);

  if (entity && requestedLabel) {
    const safeEntity = escapeCypherLiteral(entity.toLowerCase());
    // Determine if entity itself is likely the source or target
    if (/\bdepend(s|ing)?\s+on\b|\buse(s|d)?\b|\bconnected\b|\bimpact|\breferenc/.test(lower)) {
      return `MATCH (n:${requestedLabel})-[r*1..2]->(t) WHERE toLower(t.name) CONTAINS '${safeEntity}' RETURN n, t LIMIT ${limit}`;
    }
    return `MATCH (n:${requestedLabel})-[r*1..2]-(t) WHERE toLower(t.name) CONTAINS '${safeEntity}' RETURN n, t LIMIT ${limit}`;
  }

  if (entity) {
    const safeEntity = escapeCypherLiteral(entity.toLowerCase());
    return `MATCH (a)-[r]-(b) WHERE toLower(a.name) CONTAINS '${safeEntity}' OR toLower(b.name) CONTAINS '${safeEntity}' RETURN a, r, b LIMIT ${limit}`;
  }

  if (requestedLabel) {
    if (/\bhigh\s*risk\b|\bcritical\b/.test(lower)) {
      return `MATCH (n:${requestedLabel})-[r]-(m) WHERE toLower(n.criticality) = 'high' RETURN n, r, m LIMIT ${limit}`;
    }
    return `MATCH (n:${requestedLabel})-[r]-(m) RETURN n, r, m LIMIT ${limit}`;
  }

  const words = question
    .toLowerCase()
    .replace(/[^a-z0-9_.\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !['what', 'which', 'show', 'that', 'this', 'with', 'from', 'have', 'does', 'depend', 'depends', 'connected', 'about', 'components', 'component'].includes(w));

  if (words.length > 0) {
    const keyword = escapeCypherLiteral(words[0]);
    return `MATCH (a)-[r]-(b) WHERE toLower(a.name) CONTAINS '${keyword}' OR toLower(a.description) CONTAINS '${keyword}' RETURN a, r, b LIMIT ${limit}`;
  }

  return `MATCH (a)-[r]->(b) RETURN a, r, b LIMIT ${limit}`;
}

export function buildDeterministicQueryExplanation(
  question: string,
  nodeCount: number,
  edgeCount: number,
  sampleNames: string[]
): string {
  if (nodeCount === 0) {
    return `No matching components were found for "${question}". Try specifying an application, table, field (such as ACCOUNT.BALANCE), or business rule name.`;
  }
  const preview = sampleNames.slice(0, 5).join(', ');
  const suffix = sampleNames.length > 5 ? `, and ${sampleNames.length - 5} more` : '';
  return `Found ${nodeCount} matching components and ${edgeCount} connecting relationships for "${question}", including ${preview}${suffix}. Select any node in the graph to inspect its dependencies or run impact analysis.`;
}

export async function generateQueryResultExplanation(
  question: string,
  cypher: string,
  matchedNames: string[],
  edgeCount: number
): Promise<{ explanation: string; aiProvider: 'anthropic' | 'deterministic' }> {
  const client = getClient();
  if (!client) {
    return {
      explanation: buildDeterministicQueryExplanation(
        question,
        matchedNames.length,
        edgeCount,
        matchedNames
      ),
      aiProvider: 'deterministic',
    };
  }

  try {
    const response = await client.messages.create({
      model: env.ANTHROPIC_MODEL,
      max_tokens: 300,
      system:
        'You are GraphLens AI. Provide a concise, clear plain-English summary (2-3 sentences) of the Cypher query results based strictly on the matched component names and counts provided. Never fabricate component names or source code.',
      messages: [
        {
          role: 'user',
          content: `Question: ${question}\nExecuted Cypher: ${cypher}\nMatched components (${matchedNames.length}): ${matchedNames.slice(0, 25).join(', ')}\nRelationships returned: ${edgeCount}`,
        },
      ],
    });
    const text = extractTextContent(response);
    if (text) {
      return { explanation: text, aiProvider: 'anthropic' };
    }
  } catch {
    // Graceful fallback if API fails transiently
  }

  return {
    explanation: buildDeterministicQueryExplanation(
      question,
      matchedNames.length,
      edgeCount,
      matchedNames
    ),
    aiProvider: 'deterministic',
  };
}

/**
 * Generates an executive & technical explanation of deterministic impact analysis results.
 * Never alters or invents riskScore or riskLevel — explains the deterministic facts only.
 */
export async function generateImpactExplanation(
  analysis: ImpactAnalysisResult
): Promise<ImpactExplanation> {
  const client = getClient();
  const timestamp = new Date().toISOString();

  const compactMetadata = {
    target: {
      name: analysis.target.name,
      type: analysis.target.type,
      domain: analysis.target.domain,
      criticality: analysis.target.criticality,
    },
    deterministicScore: analysis.riskScore,
    riskClassification: analysis.riskLevel,
    maxTraversalDepth: analysis.maxDepth,
    totalImpactedComponents: analysis.totalImpacted,
    totalReliedOnComponents: analysis.totalReliedOn,
    breakdown: analysis.riskBreakdown,
    hop1Affected: analysis.affectedComponents
      .filter((c) => c.hopDistance === 1)
      .slice(0, 12)
      .map((c) => ({ name: c.node.name, type: c.node.type, via: c.relationshipTypes })),
    deeperAffectedSample: analysis.affectedComponents
      .filter((c) => c.hopDistance > 1)
      .slice(0, 12)
      .map((c) => ({ name: c.node.name, type: c.node.type, hop: c.hopDistance })),
    reliedOnSample: analysis.reliedOnComponents
      .slice(0, 10)
      .map((c) => ({ name: c.node.name, type: c.node.type, hop: c.hopDistance })),
  };

  if (client) {
    try {
      const response = await client.messages.create({
        model: env.ANTHROPIC_MODEL,
        max_tokens: 650,
        system:
          'You are a Principal Enterprise Architect in GraphLens. Explain the provided deterministic dependency impact analysis clearly for engineers and business stakeholders. Keep the deterministic riskScore and riskLevel unchanged—do NOT invent scores or components not in the payload. Respond strictly as JSON: {"summary": string, "keyRisks": string[], "recommendations": string[]}.',
        messages: [
          {
            role: 'user',
            content: `Explain this deterministic change impact analysis:\n${JSON.stringify(compactMetadata, null, 2)}`,
          },
        ],
      });

      const parsed = extractJsonObject(extractTextContent(response));
      if (
        parsed &&
        typeof parsed.summary === 'string' &&
        Array.isArray(parsed.keyRisks) &&
        Array.isArray(parsed.recommendations)
      ) {
        return {
          summary: parsed.summary,
          keyRisks: parsed.keyRisks.map(String).slice(0, 5),
          recommendations: parsed.recommendations.map(String).slice(0, 5),
          aiProvider: 'anthropic',
          generatedAt: timestamp,
        };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      return buildDeterministicImpactExplanation(
        analysis,
        timestamp,
        `Claude API unavailable (${msg}); generated deterministic explanation from graph traversal metrics.`
      );
    }
  }

  return buildDeterministicImpactExplanation(
    analysis,
    timestamp,
    'ANTHROPIC_API_KEY is not configured; generated deterministic architectural explanation from traversal facts.'
  );
}

function buildDeterministicImpactExplanation(
  analysis: ImpactAnalysisResult,
  generatedAt: string,
  notice?: string
): ImpactExplanation {
  const { target, riskLevel, riskScore, totalImpacted, totalReliedOn, riskBreakdown } = analysis;
  const directAffected = analysis.affectedComponents.filter((c) => c.hopDistance === 1);
  const directNames = directAffected
    .slice(0, 4)
    .map((c) => c.node.name)
    .join(', ');

  const summary =
    totalImpacted === 0
      ? `Modifying ${target.name} (${target.type}) carries ${riskLevel} risk (score ${riskScore}) with zero downstream affected components within ${analysis.maxDepth} hops, though it relies on ${totalReliedOn} upstream component(s).`
      : `Changing ${target.name} (${target.type}) carries ${riskLevel} risk with a deterministic score of ${riskScore}, impacting ${totalImpacted} downstream component(s) across up to ${analysis.maxDepth} hops (${riskBreakdown.affectedApplications} application(s), ${riskBreakdown.affectedPrograms} program(s), ${riskBreakdown.affectedBusinessRules} business rule(s)) and relying on ${totalReliedOn} upstream prerequisite(s).`;

  const keyRisks: string[] = [];
  if (directAffected.length > 0) {
    keyRisks.push(
      `${directAffected.length} component(s) have a direct 1-hop dependency on ${target.name}, including ${directNames}${directAffected.length > 4 ? ', and others' : ''}.`
    );
  }
  if (riskBreakdown.affectedBusinessRules > 0) {
    keyRisks.push(
      `${riskBreakdown.affectedBusinessRules} business rule(s) evaluate or depend on this component, risking compliance or validation regressions.`
    );
  }
  if (riskBreakdown.affectedApplications > 0) {
    keyRisks.push(
      `Blast radius spans ${riskBreakdown.affectedApplications} enterprise application(s), requiring coordinated cross-team release testing.`
    );
  }
  if (keyRisks.length === 0) {
    keyRisks.push(`Localized scope with ${totalImpacted} impacted component(s) and minimal transitive fan-out.`);
  }

  const recommendations: string[] = [
    riskLevel === 'High'
      ? `Stage changes behind backward-compatible interfaces or dual-field migration and notify owners of all ${riskBreakdown.affectedApplications} affected application(s).`
      : riskLevel === 'Medium'
        ? `Coordinate regression tests across the ${directAffected.length} direct 1-hop dependents prior to deployment.`
        : `Run targeted unit and integration tests for ${target.name} and its immediate connections before release.`,
    totalReliedOn > 0
      ? `Verify contracts with the ${totalReliedOn} upstream relied-on component(s) before altering schemas or behavior.`
      : `No upstream dependencies detected within ${analysis.maxDepth} hops; focus verification on interface consumers.`,
  ];

  return {
    summary,
    keyRisks,
    recommendations,
    aiProvider: 'deterministic',
    generatedAt,
    notice,
  };
}
