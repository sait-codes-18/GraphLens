import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { DEMO_DATASET } from '../src/data/demoDataset.js';
import { validateReadOnlyCypher } from '../src/services/cypherSecurity.js';
import { analyzeImpact } from '../src/services/impactEngine.js';
import { executeInMemoryCypher } from '../src/services/inMemoryCypherEngine.js';
import { validateAndNormalizeJsonDataset } from '../src/services/jsonImportService.js';

describe('Demo Banking Dataset', () => {
  it('contains 16 presentation-friendly components (12-18) and 23 relationships (15-25) with ACCOUNT.BALANCE', () => {
    expect(DEMO_DATASET.nodes).toHaveLength(16);
    expect(DEMO_DATASET.edges).toHaveLength(23);

    const types = new Set(DEMO_DATASET.nodes.map((n) => n.type));
    expect(types.has('Application')).toBe(true);
    expect(types.has('Program')).toBe(true);
    expect(types.has('Table')).toBe(true);
    expect(types.has('Field')).toBe(true);
    expect(types.has('BusinessRule')).toBe(true);
    expect(types.has('ExternalService')).toBe(true);

    const balance = DEMO_DATASET.nodes.find((n) => n.name === 'ACCOUNT.BALANCE');
    expect(balance).toBeDefined();
    expect(balance?.type).toBe('Field');
  });
});

describe('Cypher Read-Only Security Validator', () => {
  it('permits safe MATCH queries including :CALLS relationships and string literals', () => {
    const res = validateReadOnlyCypher(
      "MATCH (p:Program)-[r:CALLS|READS]->(t) WHERE t.name = 'set_balance' RETURN p, r, t",
      150
    );
    expect(res.valid).toBe(true);
    expect(res.readOnly).toBe(true);
    expect(res.sanitizedCypher).toMatch(/LIMIT 150$/);
  });

  it('blocks write operations and administrative clauses', () => {
    const blocked = [
      'MATCH (n) DELETE n RETURN n',
      'MATCH (n) DETACH DELETE n RETURN n',
      'CREATE (n:Program {name: "X"}) RETURN n',
      'MERGE (n:Table {name: "Y"}) RETURN n',
      'MATCH (n) SET n.name = "hacked" RETURN n',
      'MATCH (n) REMOVE n.owner RETURN n',
      'CALL db.labels()',
      'MATCH (n) RETURN n; DELETE n',
    ];
    for (const query of blocked) {
      const res = validateReadOnlyCypher(query, 100);
      expect(res.valid).toBe(false);
    }
  });
});

describe('Deterministic Impact Analysis Engine', () => {
  it('computes repeatable High risk impact for ACCOUNT.BALANCE within 4 hops', () => {
    const first = analyzeImpact(DEMO_DATASET, 'fld-acct-balance', 4);
    const second = analyzeImpact(DEMO_DATASET, 'fld-acct-balance', 4);

    expect(first.riskLevel).toBe('High');
    expect(first.riskScore).toBeGreaterThanOrEqual(10);
    expect(first.riskScore).toBe(second.riskScore);
    expect(first.totalImpacted).toBeGreaterThanOrEqual(8);
    expect(first.totalReliedOn).toBeGreaterThanOrEqual(1);
    expect(first.affectedComponents.every((c) => c.hopDistance <= 4)).toBe(true);
    expect(first.dependencyPaths.length).toBeGreaterThan(0);
  });

  it('computes Medium and Low risk classifications accurately', () => {
    const acctBalProg = analyzeImpact(DEMO_DATASET, 'prog-acctbal01', 4);
    expect(acctBalProg.riskScore).toBeGreaterThanOrEqual(4);
    expect(acctBalProg.riskScore).toBeLessThanOrEqual(9);
    expect(acctBalProg.riskLevel).toBe('Medium');

    const stmtProg = analyzeImpact(DEMO_DATASET, 'prog-stmtgen', 4);
    expect(stmtProg.riskScore).toBeLessThan(4);
    expect(stmtProg.riskLevel).toBe('Low');
  });
});

describe('In-Memory Read-Only Cypher Engine', () => {
  it('resolves programs depending on ACCOUNT.BALANCE', () => {
    const res = executeInMemoryCypher(
      DEMO_DATASET,
      "MATCH (p:Program)-[r*1..2]->(f:Field) WHERE toLower(f.name) = 'account.balance' RETURN p, f LIMIT 50"
    );
    const names = res.nodes.map((n) => n.name);
    expect(names).toContain('ACCOUNT.BALANCE');
    expect(names).toContain('ACCTBAL01');
    expect(names).toContain('PAYPROC02');
  });

  it('resolves applications using CUSTOMER.DATA', () => {
    const res = executeInMemoryCypher(
      DEMO_DATASET,
      "MATCH (a:Application)-[r*1..2]->(t) WHERE toLower(t.name) = 'customer.data' RETURN a, t LIMIT 50"
    );
    const names = res.nodes.map((n) => n.name);
    expect(names).toContain('Core Banking Platform');
    expect(names).toContain('Payment Processing Hub');
  });

  it('resolves tables connected to the payment application', () => {
    const res = executeInMemoryCypher(
      DEMO_DATASET,
      "MATCH (a:Application)-[r:CONTAINS|USES|READS|WRITES*1..2]->(t:Table) WHERE toLower(a.name) CONTAINS 'payment' RETURN a, t LIMIT 50"
    );
    const tables = res.nodes.filter((n) => n.type === 'Table').map((n) => n.name);
    expect(tables).toContain('PAYMENT_QUEUE');
    expect(tables).toContain('ACCOUNT');
  });
});

describe('JSON Import Validator & Normalizer', () => {
  it('normalizes alternative node/relationship schemas', () => {
    const normalized = validateAndNormalizeJsonDataset({
      name: 'Custom ERP',
      components: [
        { id: '1', name: 'ERP Portal', kind: 'app' },
        { id: '2', name: 'ORDER_ENTRY', kind: 'module' },
      ],
      relationships: [
        { from: 'ERP Portal', to: 'ORDER_ENTRY', relationship: 'contains' },
      ],
    });
    expect(normalized.nodes).toHaveLength(2);
    expect(normalized.nodes[0].type).toBe('Application');
    expect(normalized.nodes[1].type).toBe('Program');
    expect(normalized.edges[0].type).toBe('CONTAINS');
  });

  it('throws clear errors on dangling edges', () => {
    expect(() =>
      validateAndNormalizeJsonDataset({
        nodes: [{ id: 'a', name: 'Node A', type: 'Program' }],
        edges: [{ source: 'a', target: 'missing', type: 'CALLS' }],
      })
    ).toThrow(/unknown target node/i);
  });
});

describe('Express 5 API Integration', () => {
  it('serves dashboard, graph, inspector, impact, NL query, cypher security, and JSON upload over session cookies', async () => {
    const app = createApp();
    const agent = request.agent(app);

    const rootHtml = await agent.get('/');
    expect(rootHtml.status).toBe(200);
    expect(rootHtml.text).toContain('GraphLens');

    const health = await agent.get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.ok).toBe(true);

    const dash = await agent.get('/api/dashboard');
    expect(dash.status).toBe(200);
    expect(dash.body.totalNodes).toBe(16);
    expect(dash.body.totalRelationships).toBe(23);

    const inspector = await agent.get('/api/graph/node/fld-acct-balance');
    expect(inspector.status).toBe(200);
    expect(inspector.body.node.name).toBe('ACCOUNT.BALANCE');
    expect(inspector.body.incomingRelationships.length).toBeGreaterThan(5);

    const impact = await agent
      .post('/api/impact')
      .send({ nodeId: 'fld-acct-balance', maxDepth: 4 });
    expect(impact.status).toBe(200);
    expect(impact.body.riskLevel).toBe('High');
    expect(impact.body.riskScore).toBeGreaterThanOrEqual(10);
    expect(impact.body.explanation.summary).toBeTruthy();

    const nlRes = await agent
      .post('/api/query/nl')
      .send({ question: 'What programs depend on ACCOUNT.BALANCE?' });
    expect(nlRes.status).toBe(200);
    expect(nlRes.body.validation.readOnly).toBe(true);
    expect(nlRes.body.nodes.length).toBeGreaterThan(1);

    const ctxNlRes = await agent
      .post('/api/query/nl')
      .send({
        question: 'What business rules depend on this field?',
        contextNodeId: 'fld-acct-balance',
      });
    expect(ctxNlRes.status).toBe(200);
    expect(ctxNlRes.body.nodes.some((n: { type: string }) => n.type === 'BusinessRule')).toBe(true);

    const multipartUpload = await agent
      .post('/api/sources/upload')
      .attach(
        'file',
        Buffer.from(
          JSON.stringify({
            name: 'Multipart Uploaded Graph',
            nodes: [
              { id: 'n1', name: 'OrdersApp', type: 'Application' },
              { id: 'n2', name: 'ORDERS_TBL', type: 'Table' },
            ],
            edges: [{ source: 'n1', target: 'n2', type: 'USES' }],
          })
        ),
        'orders.json'
      );
    expect(multipartUpload.status).toBe(200);
    expect(multipartUpload.body.nodeCount).toBe(2);
    expect(multipartUpload.body.sourceName).toBe('Multipart Uploaded Graph');

    const blockedCypher = await agent
      .post('/api/query/cypher')
      .send({ cypher: 'MATCH (n) DELETE n RETURN n' });
    expect(blockedCypher.status).toBe(403);

    const uploadRes = await agent.post('/api/sources/upload').send({
      name: 'Mini Test Graph',
      nodes: [
        { id: 'app-1', name: 'MiniApp', type: 'Application' },
        { id: 'tbl-1', name: 'MINI_TBL', type: 'Table' },
      ],
      edges: [{ source: 'app-1', target: 'tbl-1', type: 'USES' }],
    });
    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.nodeCount).toBe(2);

    const customDash = await agent.get('/api/dashboard');
    expect(customDash.body.totalNodes).toBe(2);

    const demoReset = await agent.post('/api/sources/demo');
    expect(demoReset.status).toBe(200);
    expect(demoReset.body.nodeCount).toBe(16);
  });

  it('rehydrates uploaded JSON dataset from encrypted session cookies on a fresh server instance', async () => {
    const appA = createApp();
    const uploadRes = await request(appA)
      .post('/api/sources/upload')
      .attach(
        'file',
        Buffer.from(
          JSON.stringify({
            name: 'QuickPay Application',
            nodes: [
              { id: 'qp-app', name: 'QuickPay Application', type: 'Application' },
              { id: 'svc-payment', name: 'Payment Service', type: 'Program' },
              { id: 'tbl-payments', name: 'PAYMENTS', type: 'Table' },
            ],
            edges: [
              { source: 'qp-app', target: 'svc-payment', type: 'CONTAINS' },
              { source: 'svc-payment', target: 'tbl-payments', type: 'WRITES' },
            ],
          })
        ),
        'quickpay.json'
      );
    expect(uploadRes.status).toBe(200);

    const setCookies = uploadRes.headers['set-cookie'];
    expect(Array.isArray(setCookies)).toBe(true);
    const cookieHeader = (setCookies as string[]).map((c) => c.split(';')[0]).join('; ');

    // Simulate a cold/different serverless container with an unknown session ID removed from RAM
    const forgedSidOnly = cookieHeader.replace(/graphlens_sid=([^;]+)/, 'graphlens_sid=cold-instance-id.invalid');
    expect(forgedSidOnly).toContain('graphlens_data=');

    const appB = createApp();
    const inspectorRes = await request(appB)
      .get('/api/graph/node/svc-payment')
      .set('Cookie', cookieHeader);
    expect(inspectorRes.status).toBe(200);
    expect(inspectorRes.body.node.name).toBe('Payment Service');

    const statusRes = await request(appB)
      .get('/api/sources/status')
      .set('Cookie', cookieHeader);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.activeSource).toBe('json');
    expect(statusRes.body.nodeCount).toBe(3);
  });
});
