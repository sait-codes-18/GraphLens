export interface CypherValidationResult {
  valid: boolean;
  readOnly: boolean;
  sanitizedCypher: string;
  enforcedLimit: number;
  error?: string;
}

const WRITE_OR_ADMIN_KEYWORDS = [
  'CREATE',
  'MERGE',
  'DELETE',
  'DETACH',
  'SET',
  'REMOVE',
  'DROP',
  'ALTER',
  'GRANT',
  'DENY',
  'REVOKE',
  'FOREACH',
  'TERMINATE',
  'RENAME',
];

/**
 * Strips comments and string/backtick literals while preserving token boundaries
 * so validation inspects only structural Cypher keywords (avoiding false positives
 * on relationship types like [:CALLS] or string literals containing words like "set").
 */
function stripLiteralsAndComments(query: string): string {
  let out = '';
  let i = 0;
  const len = query.length;

  while (i < len) {
    const ch = query[i];
    const next = query[i + 1];

    // Single-line comment
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < len && query[i] !== '\n') i++;
      out += ' ';
      continue;
    }

    // Block comment
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < len && !(query[i] === '*' && query[i + 1] === '/')) i++;
      i += 2;
      out += ' ';
      continue;
    }

    // Single-quoted, double-quoted, or backtick-escaped identifier
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      i++;
      while (i < len) {
        if (query[i] === '\\' && i + 1 < len) {
          i += 2;
          continue;
        }
        if (query[i] === quote) {
          if (quote === '`' && query[i + 1] === '`') {
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      out += ' __LIT__ ';
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

/**
 * Removes relationship/label type annotations like `:CALLS` or `:CREATE_LOG`
 * before scanning for Cypher write keywords.
 */
function stripTypeTokens(structuralQuery: string): string {
  return structuralQuery.replace(/:[A-Za-z_][A-Za-z0-9_|]*/g, ' :__TYPE__ ');
}

export function validateReadOnlyCypher(
  rawQuery: string,
  maxResults = 250
): CypherValidationResult {
  const trimmed = rawQuery.trim().replace(/;+\s*$/, '');

  if (!trimmed) {
    return {
      valid: false,
      readOnly: false,
      sanitizedCypher: '',
      enforcedLimit: maxResults,
      error: 'Cypher query is empty.',
    };
  }

  const stripped = stripLiteralsAndComments(trimmed);

  // Disallow multi-statement queries containing semicolons outside string literals
  if (stripped.includes(';')) {
    return {
      valid: false,
      readOnly: false,
      sanitizedCypher: '',
      enforcedLimit: maxResults,
      error: 'Multiple Cypher statements separated by semicolons are not permitted.',
    };
  }

  const tokenSafe = stripTypeTokens(stripped);

  // Check dangerous write & admin keywords at word boundaries
  for (const kw of WRITE_OR_ADMIN_KEYWORDS) {
    const regex = new RegExp(`\\b${kw}\\b`, 'i');
    if (regex.test(tokenSafe)) {
      return {
        valid: false,
        readOnly: false,
        sanitizedCypher: '',
        enforcedLimit: maxResults,
        error: `Blocked non-read-only Cypher operation: ${kw} is not allowed.`,
      };
    }
  }

  // Block LOAD CSV and CALL procedures / CALL { ... } subqueries
  if (/\bLOAD\s+CSV\b/i.test(tokenSafe)) {
    return {
      valid: false,
      readOnly: false,
      sanitizedCypher: '',
      enforcedLimit: maxResults,
      error: 'Blocked Cypher operation: LOAD CSV is not allowed.',
    };
  }

  if (/\bCALL\b/i.test(tokenSafe)) {
    return {
      valid: false,
      readOnly: false,
      sanitizedCypher: '',
      enforcedLimit: maxResults,
      error: 'Blocked Cypher operation: procedure CALL statements are not allowed.',
    };
  }

  if (/\bSHOW\b/i.test(tokenSafe) || /\bUSE\b/i.test(tokenSafe)) {
    return {
      valid: false,
      readOnly: false,
      sanitizedCypher: '',
      enforcedLimit: maxResults,
      error: 'Blocked Cypher operation: administrative SHOW/USE clauses are not allowed.',
    };
  }

  // Require MATCH and RETURN for graph query safety
  if (!/\bMATCH\b/i.test(tokenSafe)) {
    return {
      valid: false,
      readOnly: false,
      sanitizedCypher: '',
      enforcedLimit: maxResults,
      error: 'Read-only queries must contain a MATCH clause.',
    };
  }

  if (!/\bRETURN\b/i.test(tokenSafe)) {
    return {
      valid: false,
      readOnly: false,
      sanitizedCypher: '',
      enforcedLimit: maxResults,
      error: 'Read-only queries must contain a RETURN clause.',
    };
  }

  // Enforce bounded LIMIT
  const limitMatch = trimmed.match(/\bLIMIT\s+(\d+)\s*$/i);
  let sanitizedCypher = trimmed;
  let enforcedLimit = maxResults;

  if (limitMatch) {
    const requested = Number.parseInt(limitMatch[1], 10);
    if (Number.isFinite(requested) && requested > 0) {
      enforcedLimit = Math.min(requested, maxResults);
      if (requested > maxResults) {
        sanitizedCypher = trimmed.replace(/\bLIMIT\s+\d+\s*$/i, `LIMIT ${maxResults}`);
      }
    } else {
      sanitizedCypher = trimmed.replace(/\bLIMIT\s+\d+\s*$/i, `LIMIT ${maxResults}`);
    }
  } else {
    sanitizedCypher = `${trimmed} LIMIT ${maxResults}`;
  }

  return {
    valid: true,
    readOnly: true,
    sanitizedCypher,
    enforcedLimit,
  };
}
